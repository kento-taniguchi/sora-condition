import { connection } from "next/server";
import { Suspense } from "react";
import { LoadingPanel } from "@/components/StatusPanels";
import { WeatherApp } from "@/components/WeatherApp";

export default function Home() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-2xl px-4 py-10">
          <LoadingPanel label="画面を準備しています…" />
        </div>
      }
    >
      <AppWithKeyStatus />
    </Suspense>
  );
}

// APIキーが設定されているかどうか（true / false）だけを画面に渡す。キーの値そのものは渡さない。
// connection() を呼ぶことで、環境変数をビルド時ではなく「アクセスされた時」に読む。
async function AppWithKeyStatus() {
  await connection();
  const hasApiKey = Boolean(process.env.OPENWEATHER_API_KEY?.trim());
  return <WeatherApp hasApiKey={hasApiKey} />;
}
