const db = require("./read-db");

const TORSO_INC = "Torso Inc";
/**
 * Perform a search in the entire armor database. Find
 * armor parts with relevant skill points. An armor is
 * valid even if only one point is found. Points can be
 * gained by matching the skill name and required skill
 * point. If the required point is negative, for it to
 * be valid, the armor should have negative points on
 * that skill as well, otherwise it would need other 
 * matching skill points to be considered valid. That
 * goes the same with positive skill points.
 * 
 * @param {Skill[]} required_skills A list of required skills
 * @return {Equipment[]} A list of armors with valid skills points
 */
const get_valid_armors = (required_skills) => {
    // need to filter blademaster/gunner as well
    return db.ARMORS.filter(a => {
        return a["skill-points"].some(skill_point => {
            return required_skills.some(required_skill => {
                return skill_point["name"] === required_skill["skill-point"] && 
                    ((skill_point["points"] > 0 && required_skill["points"] > 0) ||
                    (skill_point["points"] < 0 && required_skill["points"] < 0));
            });
        });
    });
};

/**
 * Perform a search in the entire decoration database. 
 * Find decorations with relevant skill points. A 
 * decoration is valid even if only one point is found. 
 * Points can be gained by matching the skill name and 
 * required skill point. If the required point is 
 * negative, for it to be valid, the armor should have 
 * negative points on that skill as well, otherwise it 
 * would need other matching skill points to be considered 
 * valid. That goes the same with positive skill points.
 * 
 * @param {Skill[]} required_skills A list of required skills
 * @return {Decoration[]} A list of decorations with valid skills points
 */
const get_valid_decorations = (required_skills) => {
    const decorations = db.DECORATIONS.filter(a => {
        return a["skill-points"].some(skill_point => {
            return required_skills.some(required_skill => {
                return skill_point["name"] === required_skill["skill-point"] && 
                    ((skill_point["points"] > 0 && required_skill["points"] > 0) ||
                    (skill_point["points"] < 0 && required_skill["points"] < 0));
            });
        });
    });
    const set = [];
    // Only keep one copy of decorations with same names (becase the DB keeps
    // all possible ways to make the same decoration)
    for (let i = 0; i < decorations.length; i++) {
        if (set.find(x => x["name"] === decorations[i]["name"])) continue;
        set.push({ ...decorations[i], "id": set.length });
    }

    return set;
};

/**
 * Convert a list of skill names into Skill objects.
 * 
 * @param {string[]} required_skill_names A list of names of required skills
 * @return {Skill[]} Converted list of required skills
 */
const get_required_skills = (required_skill_names) => {
    return db.SKILLS.filter(s => {
        return required_skill_names.some(req => {
            return req === s["name"];
        });
    });
};

/**
 * Filter a list of armors so that for every armor, 
 * its required skill points would not be outclassed
 * by other armors in the list. Outclassed means that
 * every required skill points has been surpassed by
 * another armor in the same & its slot number is less
 * than its competitor. An armor won't be outclassed
 * by armors from other parts.
 * 
 * @param {Equipment[]} valid_armors A list of valid armors
 * @param {Skill[]} required_skills A list of required skills
 * @return {Equipment[]} The armors not being outclassed by other armors in the same list
 */
const discard_outclassed_armors = (valid_armors, required_skills) => {
    return valid_armors.filter(curr => {

        const result = !valid_armors.some(competitor => {
            // Don't compare itself
            if (curr["name"] === competitor["name"]) return false;
            if (curr["part"] !== competitor["part"]) return false;

            // Check if the competitor will 'win'
            return required_skills.every(required_skill => {
                const curr_skill_point = curr["skill-points"]
                    .find(skill_point => skill_point["name"] === required_skill["skill-point"]);
                const curr_point_for_skill = curr_skill_point ? curr_skill_point["points"] : 0;
                const competitor_skill_point = competitor["skill-points"]
                    .find(skill_point => skill_point["name"] === required_skill["skill-point"]);
                const competitor_point_for_skill = competitor_skill_point ? competitor_skill_point["points"] : 0;
                var result = required_skill["points"] > 0 ? 
                    curr_point_for_skill <= competitor_point_for_skill : 
                    curr_point_for_skill > competitor_point_for_skill;
                return result;
            }) && curr["slots"] <= competitor["slots"];
        });
        // if (!result) {
        //     console.log(curr["name"]);
        // }
        return result;
    });
};

/**
 * Filter a list of decorated armors so that for every 
 * armor, its required skill points would not be outclassed
 * by other armors in the list. Outclassed means that
 * every required skill points has been surpassed by
 * another armor in the same & its slot number is less
 * than its competitor. An armor won't be outclassed
 * by armors from other parts. If two armors are the 
 * same, an additional check will be performed to 
 * further eliminate candidates.
 * 
 * @param {DecoratedEquipment[]} decorated_armors A list of decorated armors
 * @param {Skill[]} required_skills A list of required skills
 * @returns The decorated armors not being outclassed by other armors in the same list
 */
const discard_outclassed_decorated_armors = (decorated_armors, required_skills) => {
    return decorated_armors.filter(curr => {

        const result = !decorated_armors.some(competitor => {
            if (curr["id"] === competitor["id"]) return false;
            if (curr["equipment"]["part"] !== competitor["equipment"]["part"]) return false;
            // Check if the competitor will 'win'
            return required_skills.every(required_skill => {
                const curr_skill_point = curr["skill-points"]
                    .find(skill_point => skill_point["name"] === required_skill["skill-point"]);
                const curr_point_for_skill = curr_skill_point ? curr_skill_point["points"] : 0;
                const competitor_skill_point = competitor["skill-points"]
                    .find(skill_point => skill_point["name"] === required_skill["skill-point"]);
                const competitor_point_for_skill = competitor_skill_point ? competitor_skill_point["points"] : 0;
                if (
                    curr["equipment"]["armor-id"] === competitor["equipment"]["armor-id"] &&
                    curr["equipment"]["forge-id"] === competitor["equipment"]["forge-id"]
                ) {
                    return required_skill["points"] > 0 ? 
                        curr_point_for_skill <= competitor_point_for_skill : 
                        curr_point_for_skill >= competitor_point_for_skill;
                } else {
                    return required_skill["points"] > 0 ? 
                        curr_point_for_skill < competitor_point_for_skill : 
                        curr_point_for_skill > competitor_point_for_skill;
                }
            });
        });
        // if (!result) {
        //     console.log(curr["armor"]["name"]);
        // }
        return result;
    });
};

/**
 * Perform a search in the entire armor database. Find
 * armor parts with Torso Up skill point.
 * Torso Up works like a multiplier for the plate's skill points.
 * es. 2 points in Gunnery into plate, then with 1 piece of 'Torso Up' would result in 4 points (2x2). 
 * es2. -3 points in Gunnery into plate, then with 2 pieces of 'Torso Up' would result in -9 points (-3x3).
 * 
 * @return {Equipment[]} A list of armors with valid skills points
 */
const get_torso_up_armors = () => {
    return db.ARMORS.filter(a => {
        return a["skill-points"].some(skill_point => {
                return TORSO_INC === skill_point["name"];
        });
    });
};

const discard_dominated_armors = (armors, required_skills) => {
    const get_points = (armor, name) => {
        return armor["skill-points"]
            .filter(sp => sp["name"] === name)
            .reduce((sum, sp) => sum + sp["points"], 0);
    };

    const candidates = armors.map(armor => ({
        armor,
        torso_inc: get_points(armor, "Torso Inc"),
        defense: armor["equipment"]["defense"],
        points: required_skills.map(skill =>
            get_points(armor, skill["skill-point"]) *
            (skill["points"] > 0 ? 1 : -1)
        )
    }));

    return candidates.filter((curr, i) => {
        return !candidates.some((other, j) => {
            if (i === j) return false;

            if (curr.armor["equipment"]["part"] !==
                other.armor["equipment"]["part"]) return false;

            if (curr.torso_inc !== other.torso_inc) return false;

            if (other.defense < curr.defense) return false;

            const dominates = other.points.every(
                (points, k) => points >= curr.points[k]
            );

            if (!dominates) return false;

            const strictly_better =
                other.defense > curr.defense ||
                other.points.some(
                    (points, k) => points > curr.points[k]
                );

            return strictly_better || j < i;
        });
    }).map(candidate => candidate.armor);
};

module.exports = {
    get_valid_armors: get_valid_armors,
    get_valid_decorations: get_valid_decorations,
    get_required_skills: get_required_skills,
    discard_outclassed_armors: discard_outclassed_armors,
    discard_outclassed_decorated_armors: discard_outclassed_decorated_armors,
    get_torso_up_armors: get_torso_up_armors,
    discard_dominated_armors: discard_dominated_armors
};
