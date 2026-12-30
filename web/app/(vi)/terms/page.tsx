import { Legal, legalMetadata } from "../../legal";

export const metadata = legalMetadata("terms", "vi");

export default function Page() {
  return <Legal page="terms" lang="vi" />;
}
