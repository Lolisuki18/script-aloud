import { Legal, legalMetadata } from "../../../legal";

export const metadata = legalMetadata("privacy", "en");

export default function Page() {
  return <Legal page="privacy" lang="en" />;
}
