import { NextResponse } from "next/server";
import { getDataDriver } from "@/lib/firebase/config";

export async function GET() {
  return NextResponse.json({
    data: {
      status: "ok",
      driver: getDataDriver(),
      storage: process.env.CMS_STORAGE_DRIVER ?? getDataDriver(),
      timestamp: new Date().toISOString(),
    },
  });
}
