const choreService = require('../services/choreService');
const { validateCreateChore } = require('../utils/choreValidation');
const { isValidUuid } = require('../utils/householdValidation');

async function createChore(request, response) {
  const { errors, value } = validateCreateChore(request.body);

  if (errors.length > 0) {
    return response.status(400).json({
      error: 'Invalid chore.',
      details: errors,
    });
  }

  try {
    const result = await choreService.createChore(
      request.user.id,
      request.params.householdId.toLowerCase(),
      value,
    );

    return response.status(201).json(result);
  } catch (error) {
    if (error instanceof choreService.ChoreServiceError) {
      return response.status(error.status).json({
        error: error.message,
      });
    }

    console.error('Chore creation failed.', { code: error.code });

    return response.status(500).json({
      error: 'Unable to create chore.',
    });
  }
}

async function getChoreInstanceDetails(request, response) {
  try {
    const chore = await choreService.getChoreInstanceDetails(
      request.user.id,
      request.params.householdId.toLowerCase(),
      request.params.instanceId.toLowerCase(),
    );

    return response.status(200).json({ chore });
  } catch (error) {
    if (error instanceof choreService.ChoreServiceError) {
      return response.status(error.status).json({
        error: error.message,
      });
    }

    console.error('Chore detail lookup failed.', { code: error.code });

    return response.status(500).json({
      error: 'Unable to load chore details.',
    });
  }
}

async function setChoreInstanceCompletion(request, response) {
  const { instanceId, householdId } = request.params;
  const completed = request.body?.completed;

  if (!isValidUuid(instanceId) || typeof completed !== 'boolean') {
    return response.status(400).json({
      error:
        'A valid chore instance ID and boolean completion state are required.',
    });
  }

  try {
    const result = await choreService.setChoreInstanceCompletion(
      request.user.id,
      householdId.toLowerCase(),
      instanceId.toLowerCase(),
      completed,
    );

    return response.status(200).json(result);
  } catch (error) {
    if (error instanceof choreService.ChoreServiceError) {
      return response.status(error.status).json({ error: error.message });
    }

    console.error('Chore completion update failed.', { code: error.code });
    return response
      .status(500)
      .json({ error: 'Unable to update chore status.' });
  }
}

module.exports = {
  createChore,
  getChoreInstanceDetails,
  setChoreInstanceCompletion,
};
