import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "そら予定｜いつ出かける？ 何を持っていく？",
  description:
    "場所・やりたいこと・日時を選ぶと、予定する時間の天気を短い言葉と数値で確認できる天気予報アプリ。2つの時間帯の比較もできます。",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ja" className="h-full antialiased">
      <body className="min-h-full bg-gradient-to-b from-brand-50 to-white">{children}</body>
    </html>
  );
}
