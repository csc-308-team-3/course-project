/* global cy, describe, it */

import { createChore, createHousehold } from '../fixtures.js';

describe('Chore completion acceptance', () => {
  it('persists completion and undo when the assignee reloads the chore', () => {
    const title = 'Wash dishes after dinner';

    createHousehold('Chore completion household').then(({ household, owner }) =>
      createChore(household.id, {
        title,
        assigneeId: owner.id,
        dueDate: '2030-01-08',
      }).then(({ body: { instance } }) => {
        cy.intercept(
          'PATCH',
          `**/api/households/${household.id}/chore-instances/${instance.id}/completion`,
        ).as('updateCompletion');

        cy.visit(`/chores/${instance.id}`);
        cy.contains('h1', title).should('be.visible');
        cy.contains('button', /^Mark complete$/).click();
        cy.wait('@updateCompletion')
          .its('response.statusCode')
          .should('eq', 200);
        cy.contains('button', /^Undo completion$/).should('be.visible');

        cy.reload();
        cy.contains('button', /^Undo completion$/).click();
        cy.wait('@updateCompletion')
          .its('response.statusCode')
          .should('eq', 200);
        cy.contains('button', /^Mark complete$/).should('be.visible');

        cy.reload();
        cy.contains('h1', title).should('be.visible');
        cy.contains('button', /^Mark complete$/).should('be.visible');
      }),
    );
  });
});
