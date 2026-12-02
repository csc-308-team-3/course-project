const notificationService = require('../services/notificationService');

function handleError(response, error) {
  if (error instanceof notificationService.NotificationServiceError) {
    return response.status(error.status).json({ error: error.message });
  }
  console.error('Notification request failed.', error);
  return response
    .status(500)
    .json({ error: 'Unable to process notifications.' });
}

async function getPreferences(request, response) {
  try {
    return response.status(200).json({
      preferences: await notificationService.getPreferences(request.user.id),
    });
  } catch (error) {
    return handleError(response, error);
  }
}

async function updatePreferences(request, response) {
  try {
    return response.status(200).json({
      preferences: await notificationService.updatePreferences(
        request.user.id,
        request.body ?? {},
      ),
    });
  } catch (error) {
    return handleError(response, error);
  }
}

async function createDueSoonReminders(request, response) {
  try {
    const notifications = await notificationService.createDueSoonReminders(
      request.user.id,
    );
    return response.status(201).json({ notifications });
  } catch (error) {
    return handleError(response, error);
  }
}

module.exports = { createDueSoonReminders, getPreferences, updatePreferences };
