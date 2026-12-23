import type { ReactNode } from "react";
import { Shell, metadataFor } from "../site";

export { viewport } from "../site";
export const metadata = metadataFor("vi");

export default function Layout({ children }: { children: ReactNode }) {
  return <Shell lang="vi">{children}</Shell>;
}
