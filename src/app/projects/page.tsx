import type { Metadata } from 'next';
import { Section, LinkRow } from '@/components/lists';
import { sectionTitle } from '@/lib/home';
import { projects, projectsLede } from '@/lib/projects';

export const metadata: Metadata = {
  title: `${sectionTitle('projects')} — Ki Hyun Park`,
  description: 'Services and applications built by Ki Hyun Park.',
  alternates: { canonical: '/projects' },
};

export default function ProjectsPage() {
  return (
    <Section title={sectionTitle('projects')} lede={projectsLede}>
      {projects.map((project) => (
        <LinkRow
          key={project.href}
          href={project.href}
          name={project.name}
          description={project.description}
        />
      ))}
    </Section>
  );
}
