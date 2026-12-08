import { Link } from "react-router-dom";
export default function NotFound() {
  return (
    <div className="not-found">
      <span className="eyebrow">404 / UNCHARTED TERRITORY</span>
      <h1>
        This thread
        <br />
        ends here.
      </h1>
      <p>The page you’re looking for doesn’t exist.</p>
      <Link className="button primary" to="/">
        Start a new search ↗
      </Link>
    </div>
  );
}
