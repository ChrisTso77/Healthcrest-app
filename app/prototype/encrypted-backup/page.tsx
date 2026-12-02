import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { editorialPreviewEnabled } from '@/lib/education/library/visibility';
import { EncryptedBackupPrototype } from '@/components/prototype/EncryptedBackupPrototype';
import './prototype.css';

export const dynamic = 'force-dynamic';

export function generateMetadata(): Metadata {
  if (!editorialPreviewEnabled()) {
    return {
      title: 'Page not found | Healthcrest',
      robots: { index: false, follow: false },
    };
  }
  return {
    title: 'Encrypted Habit Backup Prototype (HC-609 / HC-702) · Local Preview',
    robots: { index: false, follow: false },
  };
}

export default function EncryptedBackupPrototypePage() {
  if (!editorialPreviewEnabled()) {
    notFound();
  }
  return <EncryptedBackupPrototype />;
}
