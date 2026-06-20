import { Injectable } from '@nestjs/common';
import type { VacancyNormalizedV1, VacancyRequirementType } from '@applypilot/shared-types';
import type {
  VacancyExtractInput,
  VacancyRequirementProvider,
} from './vacancy-requirement.provider';

type Section = 'requirements' | 'responsibilities' | 'nicetohave' | 'benefits' | 'preamble';

const BULLET = /^[-*•·–]\s*/u;
const REQ_KEYWORDS =
  /(required|requirements?|must[- ]have|experience (with|in|of)|knowledge of|proficien|familiar with|skills?|years? of experience|understanding of|ability to)/i;
// Wording that signals a hard requirement.
const STRONG =
  /\b(required|must|strong|proven|solid|expert|advanced|deep|extensive)\b|knowledge of|experience (with|in|of)|familiar(ity)? with|proficien|understanding of|\d+\+?\s*years?/i;
// Wording that downgrades a requirement to optional even inside a Requirements list.
const OPTIONAL_HINT =
  /\b(plus|preferred|bonus|optional|nice[- ]to[- ]have|good to have)\b|is a plus/i;
const STOPWORDS = new Set([
  'the',
  'and',
  'with',
  'for',
  'of',
  'to',
  'a',
  'an',
  'in',
  'on',
  'years',
  'year',
  'experience',
]);

/**
 * Deterministic placeholder vacancy requirement extractor. No AI — it tracks the
 * current section (Requirements / Responsibilities / Nice-to-have / Benefits),
 * classifies must-have vs optional from section + wording, routes responsibilities
 * and benefits out of the requirements list, and never invents requirements or
 * metadata. Always returns a valid vacancy-normalized@v1.
 */
@Injectable()
export class VacancyRequirementExtractorStub implements VacancyRequirementProvider {
  extract(input: VacancyExtractInput): Promise<VacancyNormalizedV1> {
    const lines = input.descriptionText
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    const requirements: VacancyNormalizedV1['requirements'] = [];
    const responsibilities: string[] = [];
    const benefits: string[] = [];
    let section: Section = 'preamble';
    let index = 0;

    for (const line of lines) {
      const next = this.sectionFor(line);
      if (next) {
        section = next;
        continue;
      }

      if (section === 'responsibilities') {
        responsibilities.push(this.strip(line));
        continue;
      }
      if (section === 'benefits') {
        benefits.push(this.strip(line));
        continue;
      }

      // requirements / nicetohave / preamble
      if (!this.isRequirementLine(line)) continue;
      index += 1;
      const text = this.strip(line);
      const optional = section === 'nicetohave' || OPTIONAL_HINT.test(line);
      // Inside an explicit Requirements section, items are must-have by default
      // unless flagged optional; elsewhere, only strong wording promotes them.
      const mustHave = !optional && (section === 'requirements' || STRONG.test(line));
      requirements.push({
        id: `req-${index}`,
        type: this.inferType(line),
        text,
        mustHave,
        weight: mustHave ? 0.8 : 0.5,
        keywords: this.keywords(text),
      });
    }

    return Promise.resolve({
      schemaVersion: 1,
      source: 'stub',
      title: input.title,
      company: input.company,
      location: input.location,
      requirements,
      responsibilities,
      benefits,
      seniority: this.detect(input.descriptionText, [
        'principal',
        'senior',
        'staff',
        'lead',
        'mid',
        'junior',
      ]),
      employmentType: this.detect(input.descriptionText, [
        'full-time',
        'part-time',
        'contract',
        'internship',
      ]),
      remotePolicy: this.detect(input.descriptionText, ['remote', 'hybrid', 'on-site', 'onsite']),
    });
  }

  /** Map a standalone short heading line to a section (else null). */
  private sectionFor(line: string): Section | null {
    const key = line
      .toLowerCase()
      .replace(/^[\s:•*\-–|]+/u, '')
      .replace(/[\s:•*\-–|]+$/u, '')
      .trim();
    if (key.length === 0 || key.split(/\s+/).length > 5) return null;
    if (
      /^(requirements?|qualifications?|must[- ]haves?|what (we|you).*(need|require|looking))$/.test(
        key,
      )
    )
      return 'requirements';
    if (
      /^(responsibilities|duties|the role|role|what you('| wi)ll do|key responsibilities)$/.test(
        key,
      )
    )
      return 'responsibilities';
    if (
      /^(nice[- ]to[- ]have|nice to haves?|preferred|bonus|pluses?|good to have|optional)$/.test(
        key,
      )
    )
      return 'nicetohave';
    if (/^(benefits|perks|we offer|what we offer)$/.test(key)) return 'benefits';
    return null;
  }

  private strip(line: string): string {
    return line.replace(BULLET, '').trim();
  }

  /** A requirement line is a bullet, or a concise keyword line (not long prose). */
  private isRequirementLine(line: string): boolean {
    if (line.endsWith(':')) return false;
    if (BULLET.test(line)) return true;
    return REQ_KEYWORDS.test(line) && line.split(/\s+/).length <= 12;
  }

  private inferType(line: string): VacancyRequirementType {
    const lower = line.toLowerCase();
    if (/(degree|bachelor|master|phd|education)/.test(lower)) return 'EDUCATION';
    if (/certif/.test(lower)) return 'CERTIFICATION';
    if (/(language|english|spanish|german|french|fluent)/.test(lower)) return 'LANGUAGE';
    if (/(years?|experience)/.test(lower)) return 'EXPERIENCE';
    if (/responsib/.test(lower)) return 'RESPONSIBILITY';
    return 'SKILL';
  }

  private keywords(text: string): string[] {
    const words = text
      .toLowerCase()
      .split(/[^a-z0-9+#.]+/)
      .filter((word) => word.length > 2 && !STOPWORDS.has(word));
    return [...new Set(words)].slice(0, 8);
  }

  private detect(text: string, options: string[]): string | null {
    const lower = text.toLowerCase();
    return options.find((option) => lower.includes(option)) ?? null;
  }
}
