import { NextResponse } from "next/server";
import { apiSuccess, loadWebsiteApplicationConfig, toPublicApplicationConfig } from "@/config/application";

export function GET() {
  return NextResponse.json(apiSuccess(toPublicApplicationConfig(loadWebsiteApplicationConfig(process.env))));
}
