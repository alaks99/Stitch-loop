import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const rulesPath = resolve(process.cwd(), 'firestore.rules');
const blueprintPath = resolve(process.cwd(), 'firebase-blueprint.json');
const rules = readFileSync(rulesPath, 'utf-8');
const blueprint = JSON.parse(readFileSync(blueprintPath, 'utf-8'));

describe('Firestore security rules & blueprint invariants', () => {
  it('enforces a global default-deny safety net and no open reads or writes', () => {
    expect(rules).toMatch(/match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
    expect(rules).not.toMatch(/allow\s+(read|write|get|list|create|update|delete)\s*:\s*if\s+true/);
  });

  it('requires verified Google email ownership for all user-private paths', () => {
    expect(rules).toContain('request.auth != null');
    expect(rules).toContain('request.auth.uid == userId');
    expect(rules).toContain('request.auth.token.email_verified == true');
  });

  it('prevents user profile enumeration (PII isolation)', () => {
    expect(rules).toMatch(/match \/users\/\{userId\}[\s\S]*?allow list:\s*if false;/);
  });

  it('protects against NPE on non-existent document get while enforcing ownerId on list queries', () => {
    expect(rules).toContain('(resource == null || existing().uid == request.auth.uid)');
    expect(rules).toContain('(resource == null || existing().ownerId == request.auth.uid)');
    expect(rules).toMatch(/match \/folders\/\{folderId\}[\s\S]*?allow list:\s*if isVerifiedOwner\(userId\)\s*&& existing\(\)\.ownerId == request\.auth\.uid;/);
    expect(rules).toMatch(/match \/patterns\/\{patternId\}[\s\S]*?allow list:\s*if isVerifiedOwner\(userId\)\s*&& existing\(\)\.ownerId == request\.auth\.uid;/);
  });

  it('enforces strict allowlists, immutable ownership/timestamps, path ID validation, and parent existence', () => {
    expect(rules).toContain('data.keys().hasAll(');
    expect(rules).toContain('data.keys().hasOnly(');
    expect(rules).toContain('incoming().createdAt == request.time');
    expect(rules).toContain('incoming().createdAt == existing().createdAt');
    expect(rules).toContain('incoming().ownerId == existing().ownerId');
    expect(rules).toContain("id.matches('^[a-zA-Z0-9_\\\\-]+$')");
    expect(rules).toContain('existsAfter(/databases/$(database)/documents/users/$(userId)/folders/$(folderId))');
    expect(rules).toContain('data.parentId != folderId');
  });

  it('synchronizes entity schemas and maxLength limits with firebase-blueprint.json', () => {
    expect(blueprint.entities).toHaveProperty('UserProfile');
    expect(blueprint.entities).toHaveProperty('Folder');
    expect(blueprint.entities).toHaveProperty('PatternFile');

    expect(rules).toContain(`data.name.size() <= ${blueprint.entities.Folder.properties.name.maxLength}`);
    expect(rules).toContain(`data.title.size() <= ${blueprint.entities.PatternFile.properties.title.maxLength}`);
    expect(rules).toContain(`data.notes.size() <= ${blueprint.entities.PatternFile.properties.notes.maxLength}`);
    expect(rules).toContain(`data.displayName.size() <= ${blueprint.entities.UserProfile.properties.displayName.maxLength}`);
  });
});
