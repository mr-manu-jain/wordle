import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongodb";
import { Country } from "@/models/Country";

export const dynamic = "force-dynamic";

/**
 * GET /api/countries
 *
 * Name + code for every country, alphabetized — feeds the Worldle
 * autocomplete. Capitals/coordinates are intentionally excluded so the
 * client can't trivially compute its way to the answer.
 */
export async function GET() {
  try {
    await dbConnect();
    const countries = await Country.find({}, { _id: 0, name: 1, code: 1 })
      .sort({ name: 1 })
      .lean();

    return NextResponse.json({ countries });
  } catch (err) {
    console.error("GET /api/countries failed:", err);
    return NextResponse.json(
      { error: "Failed to load countries" },
      { status: 500 }
    );
  }
}
