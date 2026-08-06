import { google } from "googleapis";

export default async function handler(req, res) {
  try {
    const auth = new google.auth.GoogleAuth({
      credentials: {
        client_email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
        private_key: process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, "\n"),
      },
      scopes: ["https://www.googleapis.com/auth/spreadsheets.readonly"],
    });

    const sheets = google.sheets({ version: "v4", auth });

    // Replace with your Google Sheet ID (from the URL: /d/YOUR_SHEET_ID/edit)
    const spreadsheetId = "YOUR_SPREADSHEET_ID";

    const response = await sheets.spreadsheets.get({
      spreadsheetId,
    });

    const tabNames = response.data.sheets?.map((s) => s.properties.title) || [];

    return res.status(200).json({
      success: true,
      spreadsheetTitle: response.data.properties?.title,
      tabs: tabNames,
    });
  } catch (error) {
    console.error("Auth Test Error:", error);
    return res.status(500).json({
      success: false,
      error: error.message,
    });
  }
}
