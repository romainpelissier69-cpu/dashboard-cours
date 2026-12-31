import { Link } from 'react-router';
import { PageHeader } from '../../ui/PageHeader';

/** Aujourd'hui, first screen of the app (V4). */
export function TodayPage() {
  return <PageHeader title="Aujourd’hui" actions={<Link to="/cours">Focus cours</Link>} />;
}
