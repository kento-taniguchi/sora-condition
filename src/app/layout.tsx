import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "そらコンディション｜屋外活動のための天気予報",
  description:
    "日時と場所を選んで、気温・天気・湿度・降水確率・風の予報を確認できるアプリ。野球の練習や屋外活動の予定づくりに。",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ja" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
