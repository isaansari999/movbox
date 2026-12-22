/* 
Serverless Function
All frontend requests go through here to hide TMDb API key

*/
export async function GET(request) {
    const apiKey = process.env.TMDB_API_KEY;
    // Make it clear quick if the API key is missing for whatever reason
    if (!apiKey) {
        return Response.json(
            { error: "Server missing TMDB_API_KEY"},
            { status: 500}
        );
    }

    // Reading the requested TMDb path from endpoint. Default to discover 
    const incomingURL = new URL (request.url);
    const endpoint = incomingURL.searchParams.get("endpoint") || "/discover/movie";

    // 
    const tmdbUrl = new URL(`https://api.themoviedb.org/3${endpoint}`);
    for (const [key, value] of incomingURL.searchParams.entries()) {
        if (key !== "endpoint") {
            tmdbUrl.searchParams.set(key, value)
        }
    }

    tmdbUrl.searchParams.set("api_key", apiKey);
    const tmdbResponse = await fetch(tmdbUrl)
    const data = await tmdbResponse.json();

    return Response.json(data, { status: tmdbResponse.status });
}