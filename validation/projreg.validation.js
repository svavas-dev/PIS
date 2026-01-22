const Joi = require("joi");


const validateProjReg = (data) => {
    const schema = Joi.object({

    

        Teamname: Joi.string()
            .min(2)
            .max(100)
            .required(),

        projectTitle: Joi.string()
            .min(2)
            .max(200)
            .required(),

     projectCategory: Joi.string()
            .valid(
                'Software',
                'Hardware',
                'IoT',
                'Hardware+Iot',
                'Software+Iot',
                'Hardware+Software+Iot'
            )
            .required()
            

    });

    return schema.validate(data);
};

module.exports = validateProjReg;
