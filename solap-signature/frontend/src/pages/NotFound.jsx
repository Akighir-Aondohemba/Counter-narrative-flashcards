import { Link } from 'react-router-dom';
import SeoHead from '../components/SeoHead.jsx';

export default function NotFound() {
  return (
    <>
      <SeoHead title="Page not found" description="This page is no longer available." path="/properties" noindex />
      <section className="container-site py-24 text-center">
        <p className="eyebrow">404</p>
        <h1 className="mt-2 font-serif text-4xl font-semibold">This page has moved or sold out</h1>
        <p className="mx-auto mt-4 max-w-md text-ink/70">The listing or article you were looking for is no longer available. Our current portfolio is one click away.</p>
        <div className="mt-8 flex justify-center gap-3">
          <Link to="/properties" className="btn-primary">Browse properties</Link>
          <Link to="/" className="btn-outline">Home</Link>
        </div>
      </section>
    </>
  );
}
