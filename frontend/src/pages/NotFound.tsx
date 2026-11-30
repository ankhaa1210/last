import { Link } from 'react-router-dom';

export default function NotFound({ standalone = false }: { standalone?: boolean }) {
  const content = (
    <div className="mx-auto max-w-md py-16 text-center">
      <div className="text-7xl font-extrabold tracking-tight">404</div>
      <h1 className="mt-3 text-2xl font-extrabold">Page not found</h1>
      <p className="mt-2 text-sm">The page you are looking for does not exist or has been moved.</p>
      <Link to="/" className="btn btn-primary mt-6">
        Back to dashboard
      </Link>
    </div>
  );
  return standalone ? <div className="grid min-h-screen place-items-center p-4">{content}</div> : content;
}
