/** Text with **important** words. */
export function Rich({ children }: { children: string }) {
  return children.split("**").map((part, i) =>
    i % 2 ? (
      <b key={i} className="font-semibold text-ink">
        {part}
      </b>
    ) : (
      part
    ),
  );
}
