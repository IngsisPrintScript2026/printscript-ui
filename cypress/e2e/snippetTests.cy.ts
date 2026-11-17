import '../support/commands';
import { AUTH0_PASSWORD, AUTH0_USERNAME } from '../support/constants';
import { api, createSnippet, deleteSnippet, Headers, openSnippet, pollRequest, withAuth } from '../support/api';

// US #8 (create a test), US #9 (run it) and US #16 (tests run by themselves
// when the snippet changes).
describe('Snippet tests (US 8, 9 and 16)', () => {
  const name = `e2e-tests-${Date.now()}`;
  let headers: Headers;
  let snippetId: string;

  before(() => {
    cy.loginToAuth0(AUTH0_USERNAME, AUTH0_PASSWORD);
    cy.visit('/');
    withAuth((h) => {
      headers = h;
      createSnippet(h, name, 'println("hola");\n').then((id) => { snippetId = id; });
    });
  });

  beforeEach(() => {
    cy.loginToAuth0(AUTH0_USERNAME, AUTH0_PASSWORD);
    cy.visit('/');
    openSnippet(name);
  });

  after(() => {
    if (headers && snippetId) deleteSnippet(headers, snippetId);
  });

  it('US 8 and 9: creates a test in the UI and runs it', () => {
    cy.intercept('POST', '**/test/create').as('createTest');
    cy.intercept('POST', '**/test/run').as('runTest');

    cy.get('[data-testid="snippet-test-button"]').click();
    cy.contains('Test snippet').should('be.visible');
    cy.contains('label', 'Name').parent().find('input').type('imprime hola');
    cy.contains('label', 'Expected Outputs').parent().find('input').type('hola{enter}');
    cy.contains('button', 'Save').click();
    cy.wait('@createTest').its('response.statusCode').should('eq', 200);

    cy.contains('[role="tab"]', 'imprime hola').click();
    cy.contains('button', /^Test$/).click();
    cy.wait('@runTest').its('response.body.status').should('eq', 'PASSED');
    cy.contains('.MuiChip-label', 'Pass').should('be.visible');
  });

  it('US 16: editing the snippet re-runs its tests automatically', () => {
    // The test expects "hola"; after the edit it prints "chau", so it must fail.
    cy.get('[data-testid="snippet-code-editor"] textarea')
        .click()
        .type('{selectall}{backspace}println("chau");', { delay: 0 });
    cy.intercept('PUT', '**/snippet/*/update/**').as('update');
    cy.get('[data-testid="snippet-save-button"]').click();
    cy.wait('@update').its('response.statusCode').should('eq', 200);

    pollRequest({ url: `${api()}/test?snippetId=${snippetId}`, headers },
        (tests) => tests.length > 0 && tests[0].status === 'FAILED');
  });
});
