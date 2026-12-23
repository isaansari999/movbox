/* 
Serverless Function
All frontend requests go through here to hide TMDb API key
Keeps API Key hidden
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
    // Parses whole request string
    const incomingURL = new URL (request.url);

    // Endpoint is custom defined, used by tmdbClient and recommendations js files. 
    // We get whatever we need from the endpoint, default to discover for TMDb call if no endpoint specified
    const endpoint = incomingURL.searchParams.get("endpoint") || "/discover/movie";

    
    // Constructing our URL on TMDb's API with endpoint as the path
    const tmdbUrl = new URL(`https://api.themoviedb.org/3${endpoint}`);
    for (const [key, value] of incomingURL.searchParams.entries()) {
        // Also throw any other query parameter onto the URL that isn't endpoint
        if (key !== "endpoint") {
            tmdbUrl.searchParams.set(key, value)
        }
    }


    // Don't forget to attach the API key so TMDb actually gives us our data
    tmdbUrl.searchParams.set("api_key", apiKey);
    const tmdbResponse = await fetch(tmdbUrl)
    const data = await tmdbResponse.json();

    return Response.json(data, { status: tmdbResponse.status });
}