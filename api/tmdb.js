export async function GET(request) {
    const apiKey = ProcessingInstruction.env.TMDB_API_KEY;
    if (!apiKey) {
        return Response.json(
            { error: "Server missing TMD_API_KEY"},
            { status: 500}
        );
    }

    const incomingURL = new URL (request.url);
    const endpoint = incomingURL.searchParams.get("endpoint") || "/discover/movie";


    const tmdbUrl = new URL(`https://api.themoviedb.org/3${endpoint}`);
    for (const [key, value] of incomingURL.searchParams.entries()) {
        if (key !== "endpoint") {
            tmdbUrl.searchParams.set(key, value)
        }
    }

    tmdbUrl.searchParams.set("api_key", apiKey);
    const data = await tmdbResponse.json();

    return Response.json(data, { status: tmdbResponse.status });
}