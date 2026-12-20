const getter = require('./src/getter');
const decoration = require('./src/decoration_inserter');
const processor = require('./src/equipment_processor');
const get_valid_armors = getter.get_valid_armors;
const get_valid_decorations = getter.get_valid_decorations;
const get_required_skills = getter.get_required_skills;
const discard_outclassed_armors = getter.discard_outclassed_armors;
const discard_outclassed_decorated_armors = getter.discard_outclassed_decorated_armors;
const insert_decorations = decoration.insert_decorations;
const categorize_decorated_equipments = processor.categorize_decorated_equipments;
const get_torso_up_armors = getter.get_torso_up_armors;
const create_torso_up_optimized_list = processor.create_torso_up_optimized_list;

const TORSO_INC = "Torso Inc";

/**
 * Get all necessary structured data to perform gear simulation.
 * 
 * @param {string[]} skill_names A list of required skill's names
 * @param {Func} armor_filter A filter for armor, can be specific via a closure
 * @param {int} weapon_slots How many slots should the weapon have?
 * @returns {object[]} All necessary structured data to perform gear simulation.
 */
const get_data = (skill_names, armor_filter, weapon_slots) => {
    const required_skills = get_required_skills(skill_names);
    const valid_armors = armor_filter(get_valid_armors(required_skills));
    const valid_decorations = get_valid_decorations(required_skills);
    const optimal_armors = discard_outclassed_armors(valid_armors, required_skills);
    const decorated_armors = optimal_armors.map(armor => insert_decorations(armor, valid_decorations))
        .flat()
        .map((a, i) => { a["id"] = i; return a; });
    const weapon = {
        "id": -1,
        "name": "Weapon",
        "slots": weapon_slots,
        "skill-points": []
    };
    const decorated_weapon = insert_decorations(weapon, valid_decorations);
    const optimal_decorated_armors = discard_outclassed_decorated_armors(decorated_armors, required_skills);
    const parts = categorize_decorated_equipments(optimal_decorated_armors);
    const result = [];
    result.push(required_skills);
    result.push(decorated_weapon);
    result.push(parts);

    print_decorated_armors_to_output(optimal_decorated_armors);

    return result;
};

/**
 * Print all decorated armors to a file called output.json for debug purpose.
 * 
 * @param {DecoratedEquipment[]} dec_armors A list of decorated armors;
 */
const print_decorated_armors_to_output = (dec_armors) => {
    require('fs').writeFileSync('./output.json', JSON.stringify(dec_armors.map(a => {
        return {
            "armor": a["equipment"]["name"],
            "part": a["equipment"]["part"],
            "decorations": a["decorations"] ? a["decorations"]["name"] : "None"
        }
    }), null, '    '));
};

/**
 * Print the found result by the simulator to console.
 * 
 * @param {Equipment} helmet The helmet
 * @param {Equipment} plate The plate
 * @param {Equipment} gauntlet The gauntlet
 * @param {Equipment} waist The waist
 * @param {Equipment} legging The legging
 * @param {Equipment} weapon The weapon
 */
const print_result = (helmet, plate, gauntlet, waist, legging, weapon) => {
    const get_total_points = (gear) => {
        const result = {};
        for (let i = 0; i < gear.length; i++) {
            const skill_points = gear[i]["skill-points"];
            skill_points.map(skill_point => {
                if (result[skill_point["name"]] !== undefined)
                    result[skill_point["name"]] += skill_point["points"];
                else
                    result[skill_point["name"]] = skill_point["points"];
            });
        }
        return result;
    };

    console.log(helmet["equipment"]["name"] + ", ",
        plate["equipment"]["name"] + ", ",
        gauntlet["equipment"]["name"] + ", ",
        waist["equipment"]["name"] + ", ",
        legging["equipment"]["name"]);
    console.log("\n helmet: \t", helmet["decorations"]["name"], "\n",
        "plate: \t", plate["decorations"]["name"], "\n",
        "gauntlet: \t", gauntlet["decorations"]["name"], "\n",
        "waist: \t", waist["decorations"]["name"], "\n",
        "legging: \t", legging["decorations"]["name"], "\n",
        "weapon: \t", weapon["decorations"]["name"], "\n");

    console.log(get_total_points([helmet, plate, gauntlet, waist, legging, weapon]));
};

/**
 * Get all necessary structured data to perform gear simulation.
 * 
 * @param {string[]} skill_names A list of required skill's names
 * @param {Func} armor_filter A filter for armor, can be specific via a closure
 * @param {int} weapon_slots How many slots should the weapon have?
 * @returns {object[]} All necessary structured data to perform gear simulation.
 */
const get_full_data = (skill_names, armor_filter, weapon_slots) => {
    const required_skills = get_required_skills(skill_names);
    const valid_armors = armor_filter(get_valid_armors(required_skills));
    const valid_decorations = get_valid_decorations(required_skills);
    const decorated_armors = valid_armors.map(armor => insert_decorations(armor, valid_decorations))
        .flat()
        .map((a, i) => { a["id"] = i; return a; });
    const weapon = {
        "id": -1,
        "name": "Weapon",
        "slots": weapon_slots,
        "skill-points": []
    };
    const decorated_weapon = insert_decorations(weapon, valid_decorations);
    const parts = categorize_decorated_equipments(decorated_armors);
    const result = [];
    result.push(required_skills);
    result.push(decorated_weapon);
    result.push(parts);

    print_decorated_armors_to_output(decorated_armors);

    return result;
};
/**
 * Attempt to find solution by brute force, and print if it finds one.
 * 
 * @param {string[]} skill_names A list of required skill's names
 * @param {Func} armor_filter A filter for armor, can be specific via a closure
 * @param {int} weapon_slots How many slots should the weapon have?
 */
const brute_force = (skill_names, armor_filter, weapon_slots) => {
    //const data = get_data(skill_names, armor_filter, weapon_slots);
    const data = get_full_data(skill_names, armor_filter, weapon_slots);
    const required_skills = data[0];
    const decorated_weapon = data[1];
    const parts = data[2];

    const total_combinations =
    parts["helmet"].length *
    parts["plate"].length *
    parts["gauntlet"].length *
    parts["waist"].length *
    parts["legging"].length *
    Math.max(1, decorated_weapon.length);

    console.log("Total combinations:", total_combinations.toLocaleString("en-US"));

    const is_gear_satisfy_requirement = (gear, required_skills) => {
        const temp = {};
        required_skills.map(required_skill => {
            temp[required_skill["skill-point"]] = required_skill["points"];
        });

        for (let i = 0; i < gear.length; i++) {
            const skill_points = gear[i]["skill-points"];
            skill_points.map(skill_point => {
                if (temp[skill_point["name"]] !== undefined)
                    temp[skill_point["name"]] -= skill_point["points"];
            });
        }
        return Object.values(temp).every(v => v <= 0);
    };

    for (helmet of parts["helmet"]) {
        for (plate of parts["plate"]) {
            for (gauntlet of parts["gauntlet"]) {
                for (waist of parts["waist"]) {
                    for (legging of parts["legging"]) {
                        for (m_weapon of decorated_weapon) {
                            if (is_gear_satisfy_requirement([helmet, plate, gauntlet, waist, legging, m_weapon],
                                required_skills)) {
                                print_result(helmet, plate, gauntlet, waist, legging, m_weapon);
                                return;
                            }
                        }
                    }
                }
            }
        }
    }
};

/**
 * Attempt to find solution in an optimized manner, and print if it finds one.
 * 
 * @param {string[]} skill_names A list of required skill's names
 * @param {Func} armor_filter A filter for armor, can be specific via a closure
 * @param {int} weapon_slots How many slots should the weapon have?
 */
const optimized_brute_force = (skill_names, armor_filter, weapon_slots) => {
    const data = get_data(skill_names, armor_filter, weapon_slots);
    const required_skills = data[0];
    const decorated_weapon = data[1];
    const parts = data[2];

    const total_combinations =
    parts["helmet"].length *
    parts["plate"].length *
    parts["gauntlet"].length *
    parts["waist"].length *
    parts["legging"].length *
    Math.max(1, decorated_weapon.length);

    console.log("Total combinations:", total_combinations.toLocaleString("en-US"));

    const get_skill_points_so_far = (prev, armor, required_skills) => {
        const result = {};
        Object.assign(result, prev);
        armor["skill-points"].map(skill_point => {
            if (required_skills.find(required_skill => required_skill["skill-point"] === skill_point["name"])) {
                if (result[skill_point["name"]] !== undefined) {
                    result[skill_point["name"]] += skill_point["points"];
                }
                else {
                    result[skill_point["name"]] = skill_point["points"];
                }
            }
        });
        return result;
    }

    const is_gear_satisfy_requirement = (so_far, required_skills) => {
        return required_skills.every(required_skill => {
            return Object.keys(so_far).some(skill_name => {
                if (required_skill["skill-point"] === skill_name) {
                    if (required_skill["points"] > 0) {
                        return so_far[skill_name] >= required_skill["points"];
                    } else {
                        return so_far[skill_name] <= required_skill["points"];
                    }
                }
                else {
                    return false;
                }
            });
        });
    };

    for (helmet of parts["helmet"]) {
        const so_far0 = get_skill_points_so_far({}, helmet, required_skills);
        for (plate of parts["plate"]) {
            const so_far1 = get_skill_points_so_far(so_far0, plate, required_skills);
            for (gauntlet of parts["gauntlet"]) {
                const so_far2 = get_skill_points_so_far(so_far1, gauntlet, required_skills);
                for (waist of parts["waist"]) {
                    const so_far3 = get_skill_points_so_far(so_far2, waist, required_skills);
                    for (legging of parts["legging"]) {
                        const so_far4 = get_skill_points_so_far(so_far3, legging, required_skills);
                        for (m_weapon of decorated_weapon) {
                            const so_far5 = get_skill_points_so_far(so_far4, m_weapon, required_skills);
                            if (is_gear_satisfy_requirement(so_far5, required_skills)) {
                                print_result(helmet, plate, gauntlet, waist, legging, m_weapon);
                                return;
                            }
                        }
                    }
                }
            }
        }
    }
};

/**
 * Count how many "Torso Inc" a piece of gear grants.
 *
 * @param {Equipment} gear The gear to inspect
 * @returns {int} The amount of "Torso Inc" granted
 */
const count_torso_inc = (gear) => {
    return gear["skill-points"].filter(sp => sp["name"] === TORSO_INC)
        .reduce((sum, sp) => sum + sp["points"], 0);
};

/**
 * The factor the torso (plate) skill points are multiplied by. Each piece
 * granting "Torso Inc" adds one extra copy of the torso's skill points.
 *
 * @param {Equipment[]} gear The non-torso pieces of the set
 * @returns {int} The multiplier to apply to the torso's skill points
 */
const get_plate_multiplier = (gear) => {
    return 1 + gear.reduce((sum, g) => sum + count_torso_inc(g), 0);
};

/**
 * Print the found result by the simulator to console.
 * 
 * @param {Equipment} helmet The helmet
 * @param {Equipment} plate The plate
 * @param {Equipment} gauntlet The gauntlet
 * @param {Equipment} waist The waist
 * @param {Equipment} legging The legging
 * @param {Equipment} weapon The weapon
 */
const print_result_torso = (helmet, plate, gauntlet, waist, legging, weapon) => {
    const get_total_points = (gear, plate) => {
        const result = {};
        const multiplier = get_plate_multiplier(gear);
        for (let i = 0; i < gear.length; i++) {
            const skill_points = gear[i]["skill-points"];
            skill_points.map(skill_point => {
                if (result[skill_point["name"]] !== undefined)
                    result[skill_point["name"]] += skill_point["points"];
                else
                    result[skill_point["name"]] = skill_point["points"];
            });
        }
        plate["skill-points"].map(skill_point => {
            const points = skill_point["points"] * multiplier;
            if (result[skill_point["name"]] !== undefined)
                result[skill_point["name"]] += points;
            else
                result[skill_point["name"]] = points;
        });
        return result;
    };

    console.log(helmet["equipment"]["name"] + ", ",
        plate["equipment"]["name"] + ", ",
        gauntlet["equipment"]["name"] + ", ",
        waist["equipment"]["name"] + ", ",
        legging["equipment"]["name"]);

    console.log("Total Defense: ", helmet["equipment"]["defense"] + plate["equipment"]["defense"] + gauntlet["equipment"]["defense"] + waist["equipment"]["defense"] + legging["equipment"]["defense"]);

    console.log("\n helmet: \t", helmet["decorations"]["name"], "\n",
        "plate: \t", plate["decorations"]["name"], "\n",
        "gauntlet: \t", gauntlet["decorations"]["name"], "\n",
        "waist: \t", waist["decorations"]["name"], "\n",
        "legging: \t", legging["decorations"]["name"], "\n",
        "weapon: \t", weapon["decorations"]["name"], "\n");

    console.log(get_total_points([helmet, gauntlet, waist, legging, weapon], plate));
};

/**
 * Print the found result by the simulator to console.
 * 
 * @param {Equipment} helmet The helmet
 * @param {Equipment} plate The plate
 * @param {Equipment} gauntlet The gauntlet
 * @param {Equipment} waist The waist
 * @param {Equipment} legging The legging
 */
const print_result_no_weapon = (helmet, plate, gauntlet, waist, legging) => {
    const get_total_points = (gear, torso) => {
        const result = {};
        const multiplier = get_plate_multiplier(gear);
        for (let i = 0; i < gear.length; i++) {
            const skill_points = gear[i]["skill-points"];
            skill_points.map(skill_point => {
                if (result[skill_point["name"]] !== undefined)
                    result[skill_point["name"]] += skill_point["points"];
                else
                    result[skill_point["name"]] = skill_point["points"];
            });
        }
        torso["skill-points"].map(skill_point => {
            const points = skill_point["points"] * multiplier;
            if (result[skill_point["name"]] !== undefined)
                result[skill_point["name"]] += points;
            else
                result[skill_point["name"]] = points;
        });
        return result;
    };

    console.log(helmet["equipment"]["name"] + ", ",
        plate["equipment"]["name"] + ", ",
        gauntlet["equipment"]["name"] + ", ",
        waist["equipment"]["name"] + ", ",
        legging["equipment"]["name"]);

    console.log("Total Defense: ", helmet["equipment"]["defense"] + plate["equipment"]["defense"] + gauntlet["equipment"]["defense"] + waist["equipment"]["defense"] + legging["equipment"]["defense"]);

    console.log("\n helmet: \t", helmet["decorations"]["name"], "\n",
        "plate: \t", plate["decorations"]["name"], "\n",
        "gauntlet: \t", gauntlet["decorations"]["name"], "\n",
        "waist: \t", waist["decorations"]["name"], "\n",
        "legging: \t", legging["decorations"]["name"], "\n");

    console.log(get_total_points([helmet, gauntlet, waist, legging], plate));
};

/**
 * Get all necessary structured data to perform gear simulation , including torso-up armors.
 * 
 * @param {string[]} skill_names A list of required skill's names
 * @param {Func} armor_filter A filter for armor, can be specific via a closure
 * @param {int} weapon_slots How many slots should the weapon have?
 * @returns {object[]} All necessary structured data to perform gear simulation.
 */
const get_torso_up_data = (skill_names, armor_filter, weapon_slots) => {
    const required_skills = get_required_skills(skill_names);
    const valid_armors = armor_filter(get_valid_armors(required_skills));
    const valid_decorations = get_valid_decorations(required_skills);
    //const optimal_armors = discard_outclassed_armors(valid_armors, required_skills);
    const decorated_armors = valid_armors.map(armor => insert_decorations(armor, valid_decorations))
        .flat()
        .map((a, i) => { a["id"] = i; return a; });
    const weapon = {
        "id": -1,
        "name": "Weapon",
        "slots": weapon_slots,
        "skill-points": []
    };
    const decorated_weapon = insert_decorations(weapon, valid_decorations);
    //const optimal_decorated_armors = discard_outclassed_decorated_armors(decorated_armors, required_skills);

    const torso_up_armors = armor_filter(get_torso_up_armors());
    const torso_up_parts = create_torso_up_optimized_list(torso_up_armors);
    const decorated_armors_plus_torso_up = torso_up_parts.concat(decorated_armors);

    const parts = categorize_decorated_equipments(decorated_armors_plus_torso_up);

    const count_combinations = () =>
        Object.values(parts).reduce(
            (total, armors) => total * armors.length, 1
        ) * Math.max(1, decorated_weapon.length);

    const before = count_combinations();

    for (const part of Object.keys(parts)) {
        const original_count = parts[part].length;

        parts[part] = getter.discard_dominated_armors(
            parts[part], required_skills
        );

        console.log(
            `${part}: ${original_count} -> ${parts[part].length}`
        );
    }

    const after = count_combinations();

    console.log("Before optimization:", before.toLocaleString("en-US"));
    console.log("After optimization:", after.toLocaleString("en-US"));
    console.log(
        "Reduction:",
        before > 0
            ? ((1 - after / before) * 100).toFixed(4) + "%"
            : "N/A"
    );

    //TODO : setting the priority on Torso Inc, adding it into the last list of armors with decorations, create the filter in case no armor has deco to print it on the results 
    const result = [];
    result.push(required_skills);
    result.push(decorated_weapon);
    result.push(parts);

    //print_decorated_armors_to_output(decorated_armors_plus_torso_up);

    return result;
};

/**
 * Attempt to find solution in an optimized manner, and print if it finds one.
 * 
 * @param {string[]} skill_names A list of required skill's names
 * @param {Func} armor_filter A filter for armor, can be specific via a closure
 * @param {int} weapon_slots How many slots should the weapon have?
 */
const torso_up_flow = (skill_names, armor_filter, weapon_slots) => {
    const data = get_torso_up_data(skill_names, armor_filter, weapon_slots);
    const required_skills = data[0];
    const decorated_weapon = data[1];
    const parts = data[2];

    const total_combinations =
    parts["helmet"].length *
    parts["plate"].length *
    parts["gauntlet"].length *
    parts["waist"].length *
    parts["legging"].length *
    Math.max(1, decorated_weapon.length);

    console.log("Total combinations:", total_combinations.toLocaleString("en-US"));

    const get_points = (armor, name) =>
        armor["skill-points"]
            .filter(sp => sp["name"] === name)
            .reduce((sum, sp) => sum + sp["points"], 0);

    const search_order = [
        "helmet",
        "gauntlet",
        "waist",
        "legging"
    ];

    const requirements = required_skills.map(skill => ({
        name: skill["skill-point"],
        direction: skill["points"] > 0 ? 1 : -1,
        target: Math.abs(skill["points"])
    }));

    const get_max_points = (armors, skill) =>
        armors.length === 0 ? 0 : Math.max(
            ...armors.map(armor =>
                get_points(armor, skill.name) * skill.direction
            )
        );

    const max_points = {};

    for (const part of [...search_order, "plate"]) {
        max_points[part] = requirements.map(skill =>
            get_max_points(parts[part], skill)
        );
    }

    max_points["weapon"] = requirements.map(skill =>
        get_max_points(decorated_weapon, skill)
    );

    const max_torso_inc = {};

    for (const part of search_order) {
        max_torso_inc[part] = Math.max(
            0,
            ...parts[part].map(count_torso_inc)
        );
    }

    const can_reach_requirements = (
        so_far,
        torso_inc,
        next_part_index
    ) => {
        const remaining_parts = search_order.slice(next_part_index);

        const min_multiplier = 1 + torso_inc;

        const max_multiplier = min_multiplier +
            remaining_parts.reduce(
                (sum, part) => sum + max_torso_inc[part],
                0
            );

        return requirements.every((skill, i) => {
            const current =
                (so_far[skill.name] ?? 0) * skill.direction;

            const remaining = remaining_parts.reduce(
                (sum, part) => sum + max_points[part][i],
                0
            );

            const plate_points = max_points["plate"][i];

            const best_plate = Math.max(
                plate_points * min_multiplier,
                plate_points * max_multiplier
            );

            const upper_bound =
                current +
                remaining +
                best_plate +
                max_points["weapon"][i];

            return upper_bound >= skill.target;
        });
    };

    const get_skill_points_so_far = (prev, armor, required_skills, multiplier) => {
        const result = {};
        Object.assign(result, prev);
        armor["skill-points"].map(skill_point => {
            if (required_skills.find(required_skill => required_skill["skill-point"] === skill_point["name"])) {
                const points = skill_point["points"] * multiplier;
                if (result[skill_point["name"]] !== undefined) {
                    result[skill_point["name"]] += points;
                }
                else {
                    result[skill_point["name"]] = points;
                }
            }
        });
        return result;
    }

    const is_gear_satisfy_requirement = (so_far, required_skills) => {
        return required_skills.every(required_skill => {
            return Object.keys(so_far).some(skill_name => {
                if (required_skill["skill-point"] === skill_name) {
                    if (required_skill["points"] > 0) {
                        return so_far[skill_name] >= required_skill["points"];
                    } else {
                        return so_far[skill_name] <= required_skill["points"];
                    }
                }
                else {
                    return false;
                }
            });
        });
    }
    // The torso is iterated last so its skill points can be scaled by the
    // "Torso Inc" count of every other piece, which is only known by then.
    // every piece of armor that is not plate can have the torso up skill,
    // which affects the torso multiplier for the plate piece.
    for (helmet of parts["helmet"]) {
        const so_far0 = get_skill_points_so_far({}, helmet, required_skills, 1);
        const torso_inc0 = count_torso_inc(helmet);
        if (!can_reach_requirements(so_far0, torso_inc0, 1))
            continue;
        for (gauntlet of parts["gauntlet"]) {
            const so_far1 = get_skill_points_so_far(so_far0, gauntlet, required_skills, 1);
            const torso_inc1 = torso_inc0 + count_torso_inc(gauntlet);
            if (!can_reach_requirements(so_far1, torso_inc1, 2))
                continue;
            for (waist of parts["waist"]) {
                const so_far2 = get_skill_points_so_far(so_far1, waist, required_skills, 1);
                const torso_inc2 = torso_inc1 + count_torso_inc(waist);
                if (!can_reach_requirements(so_far2, torso_inc2, 2))
                    continue;
                for (legging of parts["legging"]) {
                    const so_far3 = get_skill_points_so_far(so_far2, legging, required_skills, 1);
                    const torso_inc3 = torso_inc2 + count_torso_inc(legging);
                    if (!can_reach_requirements(so_far3, torso_inc3, 4))
                        continue;
                    for (plate of parts["plate"]) {
                        const torso_multiplier = 1 + torso_inc3;
                        const so_far4 = get_skill_points_so_far(so_far3, plate, required_skills, torso_multiplier);
                        if (decorated_weapon.length === 0) {
                            // If there is no decorated weapon, the cicle in the other functions was closing and avoiding to show data,
                            // we avoid this having this fancy logic. 
                            if (is_gear_satisfy_requirement(so_far4, required_skills)) {
                                print_result_no_weapon(helmet, plate, gauntlet, waist, legging);
                                return;
                            }
                        } else {
                            for (m_weapon of decorated_weapon) {
                                const so_far5 = get_skill_points_so_far(so_far4, m_weapon, required_skills, 1);
                                if (is_gear_satisfy_requirement(so_far5, required_skills)) {
                                    print_result_torso(helmet, plate, gauntlet, waist, legging, m_weapon);
                                    return;
                                }
                            }
                        }
                    }
                }
            }
        }
    };
}

//list of skill into mhfu-db/skills.json -> .[n].name
const skill_names = ["Earplug", "Sharpness +1", "Reckless Abandon+2", "Sharp Sword"];
//hunter-type B = Blademaster
//hunter-type BG = Blademaster & Gunner ( usually special armor )
//hunter-type G = Gunner
const filter = (armor) => armor.filter(a => (a["hunter-type"] == "B" || a["hunter-type"] == "BG")).filter(a => a["rare"] <= 10).filter(a => a["rare"] >= 9);

const weapon_slots = 2;
 
console.log("______________________________________");

//console.log("Starting brute force search...");
//console.time("Brute Force");
//brute_force(skill_names, filter, weapon_slots);
//console.timeEnd("Brute Force");
//console.log("Ending brute force search...");
//console.log("______________________________________");
//console.log("Starting optimized brute force search...");
//console.time('Optimized');
//optimized_brute_force(skill_names, filter, weapon_slots);
//console.timeEnd('Optimized');
//console.log("Ending optimized brute force search...");
//console.log("______________________________________");

console.log("Starting torso up flow search...");
console.time('Torso Up flow');
torso_up_flow(skill_names, filter, weapon_slots);
console.timeEnd('Torso Up flow');
console.log("Ending torso up flow search...");
console.log("______________________________________");

