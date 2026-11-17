import '../support/commands';
import { AUTH0_PASSWORD, AUTH0_USERNAME } from '../support/constants';
import { createSnippet, deleteSnippet, Headers, withAuth } from '../support/api';

// US #5: list the accessible snippets, filter and sort them.
describe('Snippet list: filters and sorting (US 5)', () => {
  const prefix = `e2e-orden-${Date.now()}`;
  const ids: string[] = [];
  let headers: Headers;

  before(() => {
    cy.loginToAuth0(AUTH0_USERNAME, AUTH0_PASSWORD);
    cy.visit('/');
    withAuth((h) => {
      headers = h;
      createSnippet(h, `${prefix}-a`, 'println("a");\n').then((id) => ids.push(id));
      createSnippet(h, `${prefix}-b`, 'println("b");\n').then((id) => ids.push(id));
    });
  });

  beforeEach(() => {
    cy.loginToAuth0(AUTH0_USERNAME, AUTH0_PASSWORD);
    cy.intercept('POST', '**/snippet/filter*').as('filter');
    cy.visit('/');
    cy.wait('@filter');
  });

  after(() => {
    if (headers) ids.forEach((id) => deleteSnippet(headers, id));
  });

  const rows = () => cy.get('[data-testid^="snippet-row-"]');
  const pick = (testId: string, value: string) => {
    cy.get(`[data-testid="${testId}"]`).parent().find('[role="combobox"]').click();
    cy.get(`li[data-value="${value}"]`).click();
  };

  it('searches by name', () => {
    cy.get('[data-testid="snippet-search-input"] input').type(prefix);
    cy.wait('@filter').its('request.body.name').should('eq', prefix);
    rows().should('have.length', 2);
  });

  it('sorts by name both ways', () => {
    cy.get('[data-testid="snippet-search-input"] input').type(prefix);
    cy.wait('@filter');
    rows().first().should('contain.text', `${prefix}-a`);

    cy.get('[data-testid="snippet-sort-name"]').click();
    cy.wait('@filter').its('request.body').should('include', { sortBy: 'NAME', order: 'DESC' });
    rows().first().should('contain.text', `${prefix}-b`);
  });

  it('filters by language, validity and relation', () => {
    pick('snippet-filter-language', 'printscript');
    cy.wait('@filter').its('request.body.language').should('eq', 'printscript');

    pick('snippet-filter-compliance', 'PASSED');
    cy.wait('@filter').its('request.body.compliance').should('eq', 'PASSED');

    pick('snippet-filter-property', 'OWNER');
    cy.wait('@filter').its('request.body.property').should('eq', 'OWNER');
    rows().should('have.length.greaterThan', 0);
  });
});
