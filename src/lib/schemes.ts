
import schemesData from '@/data/schemes.json';

export interface Scheme {
  id: string;
  state: string;
  state_name: string;
  name_en: string;
  name_local: string;
  category: string;
  gender: string;
  min_age: number;
  max_age: number;
  income_limit: number;
  occupations: string[];
  eligibility: string;
  benefit: string;
  documents: string[];
  steps: string[];
  link: string;
  description_en: string;
  description_local: string;
}

const schemes: Scheme[] = schemesData as Scheme[];

// Profile input used by the eligibility finder.
export interface SchemeFinderInput {
  age: number;
  income: number;
  occupation: string;
  state?: string;
  gender?: string;
}

interface EligibilityMatch {
  schemeId: string;
  score: number;
  reason: string;
  missingCriteria: string[];
}

// Detect the geographical scope requested by the user.
function getSearchScope(
  query: string,
  defaultStateCode?: string
): string {
  const normalizedQuery = query.toLowerCase();

  const stateEntries = Array.from(
    new Map(
      schemes
        .filter((scheme) => scheme.state !== 'National')
        .map((scheme) => [
          scheme.state,
          {
            code: scheme.state,
            name: scheme.state_name,
          },
        ])
    ).values()
  );

  // Explicitly mentioned state takes priority.
  const matchedState = stateEntries.find((state) =>
    normalizedQuery.includes(state.name.toLowerCase())
  );

  if (matchedState) {
    return matchedState.code;
  }

  // Explicit India-wide or central government requests.
  if (
    /\b(india|indian|national|central government|central schemes|across india)\b/i.test(
      normalizedQuery
    )
  ) {
    return 'National';
  }

  // Use the selected language's default scope if no location is mentioned.
  return defaultStateCode || 'All';
}

// Search schemes using geographical filtering and topic matching.
export function searchSchemes(
  query: string,
  stateCode?: string
): Scheme[] {
  const scope = getSearchScope(query, stateCode);

  let results = [...schemes];

  // Strict geographical filtering: never mix state and national records.
  if (scope !== 'All') {
    results = results.filter((scheme) => scheme.state === scope);
  }

  if (!query || query.trim() === '') {
    return results;
  }

  const stopWords = new Set([
    'the',
    'and',
    'for',
    'are',
    'what',
    'which',
    'who',
    'how',
    'can',
    'does',
    'have',
    'has',
    'with',
    'from',
    'about',
    'government',
    'schemes',
    'scheme',
    'introduced',
    'available',
    'tell',
    'me',
    'please',
    'indian',
    'india',
    'national',
    'central',
    'show',
    'list',
    'give',
    'some',
    'any',
    'in',
    'of',
    'to',
    'is',
    'on',
    'my',
    'i',
    'want',
    'need'
  ]);

  // Normalize common variations before searching.
  const terms = query
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter(
      (term) => term.length > 2 && !stopWords.has(term)
    )
    .map((term) => {
      if (term === 'farmers') return 'farmer';
      if (term === 'agricultural') return 'agriculture';
      if (term === 'women') return 'woman';
      if (term === 'students') return 'student';
      if (term === 'workers') return 'worker';

      return term;
    });

  // If the query contains no meaningful topic words,
  // return the geographically filtered results.
  if (terms.length === 0) {
    return results;
  }

  results = results.filter((scheme) => {
    const searchString = [
      scheme.name_en,
      scheme.name_local,
      scheme.category,
      scheme.eligibility,
      scheme.benefit,
      scheme.description_en,
      scheme.description_local,
      scheme.documents.join(' '),
      scheme.occupations.join(' ')
    ]
      .join(' ')
      .toLowerCase();

    // At least one meaningful topic term must match.
    return terms.some((term) => searchString.includes(term));
  });

  return results;
}

// Find schemes matching a user's profile.

export function findSchemesByProfile(
  input: SchemeFinderInput
): Scheme[] {
  let results = [...schemes];

  // Apply state filter.
  if (input.state && input.state !== 'All') {
    results = results.filter(
      (scheme) => scheme.state === input.state
    );
  }

  // Apply age filter.
  results = results.filter(
    (scheme) =>
      input.age >= scheme.min_age &&
      input.age <= scheme.max_age
  );

  // Apply income filter.
  results = results.filter(
    (scheme) =>
      scheme.income_limit === 0 ||
      input.income <= scheme.income_limit
  );

  // Apply occupation filter.
  if (input.occupation && input.occupation !== 'All') {
    results = results.filter((scheme) =>
      scheme.occupations.some(
        (occupation) =>
          occupation.toLowerCase() ===
          input.occupation.toLowerCase()
      )
    );
  }

  // Apply gender filter.
  if (input.gender && input.gender !== 'All') {
  const selectedGender = input.gender.toLowerCase();

  results = results.filter(
    (scheme) =>
      scheme.gender.toLowerCase() === 'all' ||
      scheme.gender.toLowerCase() === selectedGender
  );
}

  return results;
}


// Retrieve a scheme using its ID.
export function getSchemeById(
  id: string
): Scheme | undefined {
  return schemes.find((scheme) => scheme.id === id);
}

// Get all unique scheme categories.
export function getAllCategories(): string[] {
  return Array.from(
    new Set(schemes.map((scheme) => scheme.category))
  ).sort();
}

// Get all unique occupations.
export function getAllOccupations(): string[] {
  return Array.from(
    new Set(
      schemes.flatMap((scheme) => scheme.occupations)
    )
  ).sort();
}

// Get schemes belonging to a particular state.
export function getSchemesByState(
  stateCode: string
): Scheme[] {
  if (stateCode === 'All') {
    return [...schemes];
  }

  return schemes.filter(
    (scheme) => scheme.state === stateCode
  );
}

// Format scheme information for the AI chatbot.
export function getSchemeSummaryForAI(
  schemeList: Scheme[]
): string {
  return schemeList
    .map(
      (scheme, index) => `
${index + 1}. ${scheme.name_en}
   State: ${scheme.state_name}
   Category: ${scheme.category}
   Eligibility: ${scheme.eligibility}
   Benefit: ${scheme.benefit}
   Occupations: ${scheme.occupations.join(', ')}
   Documents: ${scheme.documents.join(', ')}
   Application Steps: ${scheme.steps.join('; ')}
   Official Link: ${scheme.link}
   Description: ${scheme.description_en}
`
    )
    .join('\n');
}

export { schemes };
