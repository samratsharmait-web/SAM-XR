import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  TrendingUp,
  Route,
  Network,
  Columns2,
  Clock,
  Sparkles,
} from "lucide-react";
import SearchBox from "../components/SearchBox";
import { useApp } from "../context/AppContext";
import { api } from "../services/api";
import type { Item } from "../services/types";
import { searchLink } from "../utils/format";
const topics = [
  [
    "01",
    "TECHNOLOGY",
    "What comes after\nartificial intelligence?",
    "AI beyond large language models",
    "violet",
  ],
  [
    "02",
    "SCIENCE",
    "The next frontier\nis closer than you think.",
    "The future of space exploration",
    "blue",
  ],
  [
    "03",
    "LIVING",
    "A better way\nto build tomorrow.",
    "Sustainable cities and architecture",
    "lime",
  ],
];
export default function Home() {
  const { user } = useApp();
  const [recent, setRecent] = useState<Item[]>([]),
    [demo, setDemo] = useState<boolean | null>(null);
  useEffect(() => {
    api<{ demo: boolean }>("/health")
      .then((r) => setDemo(r.demo))
      .catch(() => setDemo(null));
  }, []);
  useEffect(() => {
    if (user)
      api<Item[]>("/history?limit=3")
        .then(setRecent)
        .catch(() => setRecent([]));
    else setRecent([]);
  }, [user]);
  return (
    <div className="home-page">
      <section className="home-search">
        <div className="eyebrow">
        LESS SEARCHING. MORE
          DISCOVERING.
        </div>
        <h1>
          Go beyond
          <br />
          the <span>obvious.</span>
          
        </h1>
        <p className="hero-description">
          Big questions. Unexpected connections. Your next discovery.
        </p>
        <SearchBox />
        <div className="quick-prompts">
          <span>
            <TrendingUp size={14} /> Try a direction
          </span>
          {["The future of AI", "Design that lasts", "Learn something new"].map(
            (q) => (
              <Link key={q} to={searchLink(q)}>
                {q}
                <ArrowUpRight size={13} />
              </Link>
            ),
          )}
        </div>
        <div className="demo-note">
          {demo === true
            ? "Demo search · illustrative results, no live web index"
            : demo === false
              ? "Web results powered by an external search provider"
              : "Search connects to your SAM-XR backend"}
        </div>
      </section>
      {recent.length > 0 && (
        <section className="recent-home">
          <div className="section-heading">
            <h2>Pick up a thought</h2>
            <Link to="/dashboard">
              View history <ArrowUpRight size={15} />
            </Link>
          </div>
          <div className="recent-links">
            {recent.map((r) => (
              <Link key={r.id} to={searchLink(r.query!, r.mode, r.focus)}>
                <Clock size={16} />
                {r.query}
                <ArrowUpRight size={16} />
              </Link>
            ))}
          </div>
        </section>
      )}
      <section className="discovery">
        <div className="section-heading">
          <h2>A spark for your next search</h2>
          <span>CURATED STARTING POINTS</span>
        </div>
        <div className="topic-grid">
          {topics.map(([n, category, title, q, color]) => (
            <Link key={n} to={searchLink(q)} className={`topic-card ${color}`}>
              <div className="topic-meta">
                <span>{category}</span>
                <span>{n}</span>
              </div>
              <h3>{title}</h3>
              <div className="topic-bottom">
                <span>Explore the question</span>
                <span className="round-arrow">
                  <ArrowUpRight size={19} />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>
      <section className="tools-strip">
        <Link to={searchLink("Human creativity and AI", "research")}>
          <Network size={20} />
          <div>
            <h3>Connect the dots</h3>
            <p>Explore a topic with Search Map.</p>
          </div>
          <ArrowUpRight size={17} />
        </Link>
        <Link to={searchLink("Renewable energy trade-offs")}>
          <Columns2 size={20} />
          <div>
            <h3>See every side</h3>
            <p>Put your sources side by side.</p>
          </div>
          <ArrowUpRight size={17} />
        </Link>
        <Link to="/journeys">
          <Route size={20} />
          <div>
            <h3>Keep the thread</h3>
            <p>Give your curiosity a journey.</p>
          </div>
          <ArrowUpRight size={17} />
        </Link>
      </section>
    </div>
  );
}
