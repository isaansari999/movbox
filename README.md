# Movbox
Movbox is a personal movie tracking and recommendation web app built with vanilla HTML/CSS/JavaScript, Supabase, and TMDb API. 

# Purpose & Why I made it
I built Movbox because I love watching movies, but far too often I find recommendations that fit my taste hard to come by. Additionally, internet searches or platforms that do handle this can be a bit "noise-heavy." As a result I wanted to make a cozy application where users can scroll recommendations, log their favorite films, all in one place with low cognitive effort. 

# Getting started 

## Accessing Movbox
Getting started on Movbox is fast and easy. First, head to the live deployment on [Vercel here](https://movbox-swart.vercel.app/). The web application will **NOT** work if running index.html through live server, as the functionality requires `api/tmdb.js` to make calls to TMDb API. Without the API key (environment variable already in Vercel), the application **WILL NOT** work. 

## Account Creation
To get curated recommendations, click the sign up button in the top right and create an account. Once you create your account, you will get a confirmation email from **Supabase, not Movbox.** Clicking the link will take you to a localhost link, **don't worry, this is expected. Clicking the link means your email is authenticated,** and you are ready to login to Movbox. You are ready to scroll the recommendation carousel and log your favorite movies. 

# Features Overview
- **For You Carousel**: Gives recommendations using watched history, likes, ratings, and genres with provided explanations (*"Because you really liked..."*)
- **Film Tracking**: Track movies across **Watched**, **Liked**, and **Want to Watch** lists. 
- **Movie Searching**: Live search displaying movie posters, release year, overview, and TMDb rating all from TMDb API. 

# Architecture 
Movbox uses a 3-tier serverless architecture with zero-build frontend: 

## 1. Browser and Client: index.html, style.css, js/*.js
- In the browser/client: Search, details, recs, and similar is passed to the Vercel Serverless Proxy `/api/tmdb.js`. `js/*.js` passes authentication, CRUD, and user profile data to Supabase

## 2. Vercel Serverless 
- `/api/tmdb.js` talks to TMDb external API to retrieve movie data (rating, movie poster, overview, etc.)

## 3. Supabase
- Movbox user data is managed through Supabase:
Auth (email/password)
PostgreSQL DB 
* profiles
* user_movies

# Implemented Features vs Future Scope 

## Implemented
Full 3 part deployment (Vercel, Supabase, TMDb proxy), email/password auth, movie tracking, search, and weighted recommendation engine.

## Future Scope
Profile customization, user search, additional categories for users, and broader filtering options. 

# AI-Disclosure and Third-Party Services Acknowledgements

## AI-Acknowledgement 

In accordance with INST630 guidelines, Google Gemini was consulted during the development of Movbox. All code was drafted, approved, and finalized by me on every commit. Use of Gemini included:
- Systems and Architecture Planning: Structuring the process and approach to setup Supabase backend, then helper files, and lastly the frontend was an iterative process landed on through both initial planning, independent research, and consulting AI. Additionally Supabase troubleshooting (Auth/PostgreSQL) with additional RLS and policy setup 
- Integration and Troubleshooting: Working through recommendation engine development, querying TMDb API, poster_path URL construction (js/tmdbClient.js), and polishing UI

Gemini was consulted iteratively during development. Any suggestions or code from the AI was heavily reconstructed and integrated alongside existing architecture. Line-by-line attribution is impractical, but all code was drafted, iterated through, and finalized by me. Additionally all deployment checks and testing are my work. 

## Third-Party Services 
Third-party services used to make Movbox deployment possible and running:
- Vercel
- Supabase
- TMDb API
