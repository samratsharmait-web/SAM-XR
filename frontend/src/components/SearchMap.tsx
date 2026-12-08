import { Link } from "react-router-dom";
import { ArrowUpRight, Network } from "lucide-react";
import { searchLink } from "../utils/format";
export default function SearchMap({
  query,
  branches,
}: {
  query: string;
  branches: { label: string; query: string }[];
}) {
  return (
    <section className="map-panel panel">
      <div className="section-heading">
        <h2>
          <Network size={19} /> Search Map
        </h2>
        <span>EXPLORATION PROMPTS</span>
      </div>
      <p className="muted">
        Choose a direction. These branches are suggestions, not an extracted
        knowledge graph.
      </p>
      <div className="map-tree">
        <div className="map-root">
          {query}
          <span>YOUR STARTING POINT</span>
        </div>
        <div className="map-branches">
          {branches.map((b, i) => (
            <Link key={b.label} to={searchLink(b.query)}>
              <span className="branch-index">0{i + 1}</span>
              <strong>{b.label}</strong>
              <ArrowUpRight size={17} />
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
