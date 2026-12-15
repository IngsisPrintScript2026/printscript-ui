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

  // The detail behind the dialog also has a "Name" field: look only inside the dialog
  const testModal = () => cy.contains('h5', 'Test snippet').parent();

  it('US 8 and 9: creates a test in the UI and runs it, streaming its outputs', () => {
    cy.intercept('POST', '**/test/create').as('createTest');
    cy.intercept('POST', '**/test/run/stream').as('runTest');

    cy.get('[data-testid="snippet-test-button"]').click();
    cy.contains('Test snippet').should('be.visible');
    testModal().contains('label', 'Name').parent().find('input').type('imprime hola');
    testModal().contains('label', 'Expected Outputs').parent().find('input').type('hola{enter}');
    cy.contains('button', 'Save').click();
    cy.wait('@createTest').its('response.statusCode').should('eq', 200);

    cy.contains('[role="tab"]', 'imprime hola').click();
    cy.get('[data-testid="run-test-button"]:visible').click();
    // Only one test at a time: the button stays disabled while it runs
    cy.get('[data-testid="run-test-button"]:visible').should('be.disabled');
    cy.wait('@runTest').its('response.body.expectedOutputs').should('deep.equal', ['hola']);
    cy.get('[data-testid="test-line-ok"]', { timeout: 20000 }).should('contain.text', 'hola');
    cy.get('[data-testid="test-run-result"]').should('contain.text', 'Test passed');
    cy.contains('.MuiChip-label', 'Pass').should('be.visible');
    cy.get('[data-testid="run-test-button"]:visible').should('not.be.disabled');
  });

  it('US 9: an output that is not the expected one is marked as it comes out', () => {
    cy.intercept('POST', '**/test/create').as('createTest');
    cy.get('[data-testid="snippet-test-button"]').click();
    cy.contains('[role="tab"]', 'imprime hola').should('be.visible');
    cy.get('[role="tab"]').last().click();
    testModal().contains('label', 'Name').parent().find('input:visible').type('espera chau');
    testModal().contains('label', 'Expected Outputs').parent().find('input:visible').type('chau{enter}');
    cy.contains('button', 'Save').click();
    cy.wait('@createTest').its('response.statusCode').should('eq', 200);

    cy.contains('[role="tab"]', 'espera chau').click();
    cy.get('[data-testid="run-test-button"]:visible').click();
    cy.get('[data-testid="test-line-wrong"]', { timeout: 20000 })
        .should('contain.text', 'hola')
        .and('contain.text', 'expected: chau');
    cy.get('[data-testid="test-run-result"]').should('contain.text', 'Output mismatch');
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
        (tests) => tests.length > 0
            && tests.find((t: { name: string }) => t.name === 'imprime hola')?.status === 'FAILED');
  });
});
