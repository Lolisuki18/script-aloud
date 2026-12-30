import { Legal, legalMetadata } from "../../../legal";

export const metadata = legalMetadata("terms", "en");

export default function Page() {
  return <Legal page="terms" lang="en" />;
}
