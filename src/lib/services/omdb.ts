const OMDB_API_KEY = '7755307f';
const BASE_URL = 'https://www.omdbapi.com';

export interface OMDBResult {
  Title: string;
  Year: string;
  Type: string;
  imdbID: string;
  Poster: string;
}

export interface OMDBResponse {
  Search: OMDBResult[];
  Response: string;
  Error?: string;
}

export const searchOMDB = async (
  query: string,
): Promise<OMDBResult[]> => {
  if (!query) {
    return [];
  }

  try {
    const response = await fetch(
      `${BASE_URL}/?apikey=${OMDB_API_KEY}&s=${encodeURIComponent(query)}`,
    );
    const data: OMDBResponse = await response.json();
    return data.Response === 'True' ? data.Search : [];
  } catch {
    return [];
  }
};
