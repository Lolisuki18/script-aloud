import { decodeMusic, encodeMp3 } from "./audio";
import { hasClip, saveClip } from "./clips";
import { UserError, t } from "./i18n";
import { BATCH_ID, loadMedia, saveMedia } from "./media";
import { explain } from "./report";
import { isMic, planOf } from "./requests";
import { loadWork, tagsOf, titleOf } from "./saved";
import { SOUND } from "./script";
import { makeSound } from "./sounds";
import { type Clips, buildSteps, render } from "./timeline";
import type { SpeechRequest } from "./tts.worker";
import { findLine } from "./use-recorder";
import type { useSpeech } from "./use-speech";

export type Made = { files: { id: string; title: string; data: Blob }[]; failed: { title: string; reason: string }[] };

/** Makes an MP3 of each script, one after another. A script that fails does not stop the rest.
 *  If it is stopped, gives what is finished. Null if the user would rather not download the voices. */
export async function makeAll(
  ids: string[],
  { say, allow }: Pick<ReturnType<typeof useSpeech>, "say" | "allow">,
  onProgress: (now: { title: string; ratio: number; finished: number }) => void,
  isStopped: () => boolean,
): Promise<Made | null> {
  const scripts = ids.map((id) => {
    const work = loadWork(id);
    return { id, work, title: titleOf(work), ...planOf(work) };
  });
  // Known before the first line is made, so the question about the download comes while someone is still there.
  const missing = new Map<string, SpeechRequest>();
  for (const { keys, requests } of scripts)
    for (const [i, key] of keys.entries()) {
      if (requests[i].voice === SOUND || isMic(requests[i]) || missing.has(key)) continue;
      if (!(await hasClip(key)) && !(await findLine(key))) missing.set(key, requests[i]); // lines of the samples come with the app
    }
  if (!(await allow([...missing.values()]))) return null;

  const made: Made = { files: [], failed: [] };
  let done = 0;
  for (const [n, { id, work, title, cues, cast, requests, keys }] of scripts.entries()) {
    const show = () => onProgress({ title, ratio: missing.size ? done / missing.size : n / scripts.length, finished: made.files.length });
    show();
    try {
      if (!cues.length) throw new UserError(t("Bài này chưa có chữ nào để đọc."));
      const toRecord = await Promise.all(keys.map(async (key, i) => isMic(requests[i]) && !(await hasClip(key))));
      const unrecorded = toRecord.filter(Boolean).length;
      if (unrecorded) throw new UserError(t("Còn {n} câu bạn chưa thu.", { n: unrecorded }));
      const clips: Clips = {};
      for (const [i, key] of keys.entries()) {
        if (isStopped()) return made;
        if (clips[key]) continue;
        const request = requests[i];
        let clip = request.voice === SOUND ? makeSound(request.text) : await findLine(key);
        if (!clip) {
          clip = await say(request);
          void saveClip(key, clip);
        }
        clips[key] = clip;
        if (missing.has(key)) done++;
        show();
      }
      const music = (await loadMedia(id)).find((m) => m.slot === "music")?.file;
      const steps = buildSteps(cues, keys, clips, work.gap, work.study, cast);
      const audio = render(steps, clips, music ? { name: music.name, audio: await decodeMusic(music) } : null, work.volume);
      const data = await encodeMp3(audio, tagsOf(work));
      made.files.push({ id, title, data });
      await saveMedia(BATCH_ID, `mp3/${id}`, new File([data], title, { type: data.type })); // without room for it, the page just has to stay open
    } catch (e) {
      made.failed.push({ title, reason: e instanceof UserError ? e.message : explain(t("Không tạo được bài này. Hãy thử lại."), e) });
    }
  }
  return made;
}
