import { Link } from 'react-router-dom';
import Emote from '../components/ui/Emote';

export default function NotFound() {
  return (
    <section className="grid min-h-[80dvh] place-items-center px-4 pt-24 text-center">
      <div>
        <Emote name="dafuq" eager className="mx-auto h-36 w-auto" />
        <p className="mt-6 font-display text-6xl font-black text-neon-gradient">404</p>
        <p className="mt-3 font-display text-lg font-bold uppercase">Esta página no está nominada</p>
        <p className="mt-2 text-sm text-snow/50">El enlace no existe o la categoría ya no está disponible.</p>
        <Link to="/" className="btn-neon mt-8">
          Volver al inicio
        </Link>
      </div>
    </section>
  );
}
