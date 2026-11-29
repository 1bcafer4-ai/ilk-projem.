import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';

export function NotFound() {
  return (
    <EmptyState icon={Compass} title="Bu sayfa bulunamadı" action={<Link to="/" className="btn-gold">Ana sayfaya dön</Link>}>
      Adres hatalı olabilir. Soldaki menüden devam edebilirsin.
    </EmptyState>
  );
}
