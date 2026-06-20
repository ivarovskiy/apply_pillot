import { Injectable } from '@nestjs/common';
import type { ParsedResumeContent } from '@applypilot/shared-types';
import type { ResumeParseInput, ResumeParseProvider } from './resume-parse.provider';

type Section = 'summary' | 'skills' | 'experience' | 'education' | 'certifications' | 'other';

const MAX_LINE_FACTS = 40;
const BULLET = /^[-*•·–]\s*/u;
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/;
const ROLE_AT_COMPANY = /^(.+?)\s+(?:at|@|—|–|\|)\s+(.+)$/iu;

// Exact heading phrases (a line reduced to its core words) → section. Matching the
// whole line keeps content lines like "Experience with React" from being mistaken
// for the "Experience" heading.
const HEADINGS: Record<string, Section> = {};
const addHeadings = (section: Section, phrases: string[]) => {
  for (const phrase of phrases) HEADINGS[phrase] = section;
};
addHeadings('summary', [
  'summary',
  'profile',
  'about',
  'about me',
  'objective',
  'підсумок',
  'короткий опис',
  'про себе',
]);
addHeadings('skills', [
  'skills',
  'skill',
  'technical skills',
  'technologies',
  'tech stack',
  'навички',
]);
addHeadings('experience', [
  'experience',
  'work experience',
  'employment',
  'employment history',
  'professional experience',
  'досвід',
  'досвід роботи',
]);
addHeadings('education', ['education', 'academic background', 'освіта']);
addHeadings('certifications', [
  'certifications',
  'certification',
  'certificates',
  'licenses',
  'сертифікати',
  'сертифікат',
]);

/**
 * Deterministic placeholder parser. No AI: it reads the extracted resume text,
 * groups lines under common section headings, and conservatively extracts
 * structured skills/experience/education/certifications/summary using only the
 * user's own text — it never fabricates companies, dates, levels or claims.
 * Always produces valid resume-parsed@v1. Default for tests/CI and local dev.
 */
@Injectable()
export class ResumeParserStub implements ResumeParseProvider {
  parse(input: ResumeParseInput): Promise<ParsedResumeContent> {
    const lines = input.extractedText
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    const sections: Record<Section, string[]> = {
      summary: [],
      skills: [],
      experience: [],
      education: [],
      certifications: [],
      other: [],
    };
    let current: Section = 'other';
    for (const line of lines) {
      const heading = this.headingFor(line);
      if (heading) {
        current = heading;
        continue;
      }
      sections[current].push(line);
    }

    // Facts are one per non-empty content line (excluding headings), capped. They
    // are the evidence corpus the match engine reads, so this stays comprehensive.
    const facts = lines
      .filter((line) => this.headingFor(line) === null)
      .slice(0, MAX_LINE_FACTS)
      .map((line, index) => ({
        id: `line-${index + 1}`,
        type: 'TEXT_LINE',
        text: line,
        confidence: 1,
        source: 'stub',
      }));

    return Promise.resolve({
      schemaVersion: 1,
      source: 'stub',
      candidate: {
        name: null,
        email: this.findEmail(lines),
        phone: null,
        location: null,
        links: [],
      },
      summary: sections.summary.length > 0 ? sections.summary.join(' ') : null,
      skills: this.parseSkills(sections.skills),
      experience: this.parseExperience(sections.experience),
      education: sections.education.map((line) => ({
        institution: this.strip(line),
        degree: null,
        field: null,
        startDate: null,
        endDate: null,
      })),
      certifications: sections.certifications.map((line) => ({
        name: this.strip(line),
        issuer: null,
        issuedAt: null,
      })),
      facts,
    });
  }

  private headingFor(line: string): Section | null {
    const key = line
      .toLowerCase()
      .replace(/^[\s:•*\-–|]+/u, '')
      .replace(/[\s:•*\-–|]+$/u, '')
      .trim();
    if (key.length === 0 || key.split(/\s+/).length > 4) return null;
    return HEADINGS[key] ?? null;
  }

  private strip(line: string): string {
    return line.replace(BULLET, '').trim();
  }

  private parseSkills(lines: string[]): ParsedResumeContent['skills'] {
    const seen = new Set<string>();
    const skills: ParsedResumeContent['skills'] = [];
    for (const line of lines) {
      const cleaned = this.strip(line);
      const parts = cleaned
        .split(/[,;/|]+|\s•\s/u)
        .map((part) => part.trim())
        .filter((part) => part.length > 0);
      for (const name of parts.length > 0 ? parts : [cleaned]) {
        const key = name.toLowerCase();
        if (name.length === 0 || seen.has(key)) continue;
        seen.add(key);
        skills.push({ name, category: null, level: null });
      }
    }
    return skills;
  }

  private parseExperience(lines: string[]): ParsedResumeContent['experience'] {
    const entries: ParsedResumeContent['experience'] = [];
    let lastWasHeader = false;
    for (const line of lines) {
      const isBullet = BULLET.test(line);
      const text = this.strip(line);
      if (text.length === 0) continue;
      const last = entries[entries.length - 1];
      if (isBullet && lastWasHeader && last) {
        last.bullets.push(text);
        continue;
      }
      const { title, company } = this.splitRoleCompany(text);
      entries.push({ company, title, startDate: null, endDate: null, bullets: [] });
      lastWasHeader = !isBullet;
    }
    return entries;
  }

  /** Split "Role at Company" / "Role — Company" only on explicit separators (never on a bare hyphen, to avoid date ranges). */
  private splitRoleCompany(text: string): { title: string | null; company: string | null } {
    const match = ROLE_AT_COMPANY.exec(text);
    if (match) {
      const title = (match[1] ?? '').trim();
      const company = (match[2] ?? '').trim();
      return {
        title: title.length > 0 ? title : null,
        company: company.length > 0 ? company : null,
      };
    }
    return { title: text.length > 0 ? text : null, company: null };
  }

  private findEmail(lines: string[]): string | null {
    for (const line of lines) {
      const match = EMAIL.exec(line);
      if (match) return match[0];
    }
    return null;
  }
}
