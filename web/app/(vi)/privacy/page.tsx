import { Legal, legalMetadata } from "../../legal";

export const metadata = legalMetadata("privacy", "vi");

export default function Page() {
  return <Legal page="privacy" lang="vi" />;
}
