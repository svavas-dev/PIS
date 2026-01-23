const Joi = require("joi");

/* ============================
   CSF SCHEMA
============================ */

const csfSchema = Joi.object({
  objective: Joi.string()
    .trim()
    .min(5)
    .required(),

  targetOutcome: Joi.string()
    .trim()
    .allow("", null),

  weight: Joi.number()
    .greater(0)
    .less(101)
    .required(),

  projectedTRL: Joi.number()
    .integer()
    .min(1)
    .max(9)
    .optional(),

  projectedTimeline: Joi.string()
    .trim()
    .allow("", null),

  projectedBudget: Joi.number()
    .min(0)
    .optional(),
});

/* ============================
   CHARTER CREATE SCHEMA
============================ */

const createCharterSchema = Joi.object({
  projectAim: Joi.string()
    .trim()
    .min(20)
    .max(700) // ~100–120 words
    .required(),

  stakeholders: Joi.array()
    .items(
      Joi.object({
        role: Joi.string().required(),
        name: Joi.string().required(),
      })
    )
    .optional(),

  sponsor: Joi.string()
    .trim()
    .allow("", null),

  approvalDate: Joi.date()
    .iso()
    .optional(),

  risksAndChallenges: Joi.string()
    .trim()
    .allow("", null),

  csfs: Joi.array()
    .items(csfSchema)
    .min(1)
    .required(),
})
.required();
