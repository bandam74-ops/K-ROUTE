import Link from "next/link";

export default function NotFound() {
  return (
    <div className="container-page py-24 text-center">
      <p className="font-serif text-6xl text-gold-500">404</p>
      <p className="mt-3 text-ink-600">페이지를 찾을 수 없습니다 · Page not found</p>
      <Link href="/" className="mt-6 inline-block rounded-full bg-forest-800 px-5 py-2 text-sm text-ivory-50">K-ROUTE 홈</Link>
    </div>
  );
}
