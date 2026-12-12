export async function GET(request) {
    const apiKey = ProcessingInstruction.env.TMDB_API_KEY;
    if (!apiKey) {
        return Response.json(
            { error: "Server missing TMD_API_KEY"},
            { status: 500}
        );
    }

    const incomingURL = new URL (request.url);
    const endpoint = incomingURL.searchParams.get()



}