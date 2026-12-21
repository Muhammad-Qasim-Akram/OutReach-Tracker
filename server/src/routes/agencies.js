const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { csvUpload } = require('../middleware/csvUpload');
const {
  listAgencies,
  createAgency,
  getAgency,
  updateAgency,
  deleteAgency,
  changeAgencyStage,
  getAgencyHistory,
  addAgencyNote,
  listAgencyNotes,
  updateAgencyFollowUp,
  listOverdueAgencies,
  importAgencies,
} = require('../controllers/agencies');

const router = express.Router();

router.use(requireAuth);
router.route('/')
  .get(listAgencies)
  .post(createAgency);
router.post('/import', csvUpload.single('file'), importAgencies);
router.get('/overdue', listOverdueAgencies);
router.get('/:id/history', getAgencyHistory);
router.get('/:id/notes', listAgencyNotes);
router.patch('/:id/stage', changeAgencyStage);
router.post('/:id/notes', addAgencyNote);
router.patch('/:id/follow-up', updateAgencyFollowUp);
router.route('/:id')
  .get(getAgency)
  .put(updateAgency)
  .delete(deleteAgency);

module.exports = router;
