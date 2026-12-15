import '../support/commands';
import { AUTH0_PASSWORD, AUTH0_USERNAME } from '../support/constants';
import { api, createSnippet, deleteSnippet, Headers, openSnippet, pollRequest, withAuth } from '../support/api';

type Rule = { id: string, name: string, value: string, active: boolean };

// US #12 and #15: changing a rule reformats / relints every snippet in the
// background, without the admin waiting.
describe('Automatic formatting and linting (US 12 and 15)', () => {
  const ts = Date.now();
  const lintName = `e2e-autolint-${ts}`;
  const formatName = `e2e-autoformat-${ts}`;
  const ids: string[] = [];
  const restore: { ruleId: string, value: string, active: boolean }[] = [];
  let headers: Headers;

  const rule = (type: string, name: string) =>
      cy.request({ url: `${api()}/rules?type=${type}`, headers }).then((res) => {
        const found = (res.body as Rule[]).find((r) => r.name === name);
        expect(found, `rule ${name}`).to.exist;
        return found!;
      });

  /** Saves the rule change through the UI (US 11 / 14), remembering the old state. */
  const setRule = (type: 'LINT' | 'FORMATTING', name: string, value: string) => {
    rule(type, name).then((r) => {
      restore.push({ ruleId: r.id, value: r.value, active: r.active });
      if (r.active && r.value === value) {
        // Already like that: turn it off first so that saving from the UI is a real change
        cy.request({ method: 'PUT', url: `${api()}/rules/update`, headers,
          body: [{ ruleId: r.id, value: r.value, active: false }] });
      }
      cy.intercept('PUT', '**/rules/update').as('saveRules');
      cy.visit('/rules');
      const toggle = () => cy.get(`[aria-label="Activar ${name}"]`);
      toggle().then(($s) => { if (!$s.is(':checked')) toggle().click(); });
      cy.get(`[aria-label="${name} = ${value}"]`).click();
      cy.get(`[data-testid="rules-${type}"]`).contains('button', 'Guardar').click();
      cy.wait('@saveRules').its('response.statusCode').should('eq', 200);
    });
  };

  before(() => {
    cy.loginToAuth0(AUTH0_USERNAME, AUTH0_PASSWORD);
    cy.visit('/');
    withAuth((h) => {
      headers = h;
      createSnippet(h, lintName, 'let mi_variable: number = 1;\nprintln(mi_variable);\n').then((id) => ids.push(id));
      createSnippet(h, formatName, 'let a:number=1;\nprintln(a);\n').then((id) => ids.push(id));
    });
  });

  beforeEach(() => {
    cy.loginToAuth0(AUTH0_USERNAME, AUTH0_PASSWORD);
    cy.visit('/');
  });

  after(() => {
    if (!headers) return;
    if (restore.length) {
      cy.request({ method: 'PUT', url: `${api()}/rules/update`, headers, body: restore, failOnStatusCode: false });
    }
    ids.forEach((id) => deleteSnippet(headers, id));
  });

  it('US 15: enabling camelCase relints existing snippets in the background', () => {
    setRule('LINT', 'identifier_format', 'camel case');

    pollRequest({ url: `${api()}/snippet/${ids[0]}`, headers },
        (s) => s.lintStatus === 'FAILED' && JSON.stringify(s.lintViolations).includes('mi_variable'), 40);

    cy.visit('/');
    openSnippet(lintName);
    cy.get('[data-testid="snippet-lint-result"]').should('contain.text', 'mi_variable');
  });

  it('US 12: enabling a formatting rule reformats existing snippets in the background', () => {
    setRule('FORMATTING', 'enforce-spacing-around-equals', 'true');

    pollRequest({ url: `${api()}/snippet/${ids[1]}/download?version=formatted`, headers },
        (body) => String(body).includes(' = '), 40);
  });
});
