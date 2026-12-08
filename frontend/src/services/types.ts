export type User = {
  id: number;
  name: string;
  email: string;
  remember_history: boolean;
};
export type Result = {
  id: string;
  title: string;
  url: string;
  domain: string;
  description: string;
  source_type: string;
  published_at: string | null;
  relevance: string;
  official: boolean;
  is_demo: boolean;
};
export type Answer = {
  text: string;
  points: { text: string; source_ids: string[] }[];
  source_ids: string[];
  label: string;
  is_mock: boolean;
  lens: string;
};
export type Comparison = {
  sources: {
    id: string;
    title: string;
    url: string;
    main_claims: string;
    key_facts: string;
    date: string;
    type: string;
    distinct_terms: string[];
    is_demo: boolean;
  }[];
  similarities: string[];
  differences: string;
  contradictions: string;
  method: string;
};
export type SearchData = {
  query: string;
  mode: string;
  focus: string;
  results: Result[];
  context_id: string;
  is_demo: boolean;
  notice: string;
  provider: string;
  suggestions: string[];
  map: { label: string; query: string }[];
  confidence: {
    source_count: number;
    demo_count: number;
    unique_domains: number;
    source_types: number;
    dated_sources: number;
    latest_publication: string | null;
    official_sources: number;
    conflicts: string;
    note: string;
  };
};
export type Item = {
  id: number;
  name?: string;
  title?: string;
  query?: string;
  mode?: string;
  focus?: string;
  url?: string;
  description?: string;
  created_at: string;
  kind?: string;
  parent_id?: number | null;
  content?: Record<string, unknown>;
};
export type Container = Item & { name: string; items: Item[] };
