import { notFound } from 'next/navigation';
import { editorialPreviewEnabled } from '@/lib/education/library/visibility';
import { EncryptedBackupPrototype } from '@/components/prototype/EncryptedBackupPrototype';
import './prototype.css';

export const metadata = {
  title: 'Encrypted Habit Backup Prototype (HC-609 / HC-702) · Local Preview',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

export default function EncryptedBackupPrototypePage() {
  if (!editorialPreviewEnabled()) {
    notFound();
  }
  return <EncryptedBackupPrototype />;
}
