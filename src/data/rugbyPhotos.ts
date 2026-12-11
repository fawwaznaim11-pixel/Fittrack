// Real photos for rugby drills, from Wikimedia Commons, each used under the licence shown and
// credited where it is displayed. Resized to at most 960 px and converted to WebP.
// Files live in public/rugby/<id>/photo.webp. `similar` means the photo shows the skill in a
// match or a close variation rather than the exact drill.
import type { PhotoCredit } from './exerciseImages';

export const RUGBY_PHOTOS: Record<string, PhotoCredit & { similar?: boolean }> = {
  rg_spin_pass: { author: "Fearless Fred", license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0", source: "https://commons.wikimedia.org/wiki/File:George_Lowe_(rugby_union).jpg" },
  rg_pass_on_run: { author: "Pierre-Selim", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0", source: "https://commons.wikimedia.org/wiki/File:ST_vs_SUA_-_2012-02-18_-_Match_-_06_-_Donguy_offload.jpg" },
  rg_offload: { author: "Caroline L\u00e9na Becker", license: "CC BY 3.0", licenseUrl: "https://creativecommons.org/licenses/by/3.0", source: "https://commons.wikimedia.org/wiki/File:ST_vs_LOU_espoirs_2013_(26).JPG" },
  rg_sh_ground_pass: { author: "Pierre-Selim", license: "CC BY 3.0", licenseUrl: "https://creativecommons.org/licenses/by/3.0", source: "https://commons.wikimedia.org/wiki/File:Espoirs_Stade_toulousain_vs_Lyon_OU_(14).jpg" },
  rg_high_ball: { author: "chuttersnap", license: "CC0", licenseUrl: "http://creativecommons.org/publicdomain/zero/1.0/deed.en", source: "https://commons.wikimedia.org/wiki/File:Catching_the_ball_(Unsplash).jpg", similar: true },
  rg_lineout_jump: { author: "Patrick Khachfe", license: "CC BY-SA 2.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/2.0", source: "https://commons.wikimedia.org/wiki/File:Martin_Johnson_at_the_lineout.jpg" },
  rg_sidestep: { author: "Diliff", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0", source: "https://commons.wikimedia.org/wiki/File:Christian_Wade,_Twickenham_-_May_2012.jpg" },
  rg_ball_rip: { author: "U.S. Navy / James Kimber", license: "Public domain", licenseUrl: "https://commons.wikimedia.org/wiki/Commons:Licensing", source: "https://commons.wikimedia.org/wiki/File:US_Navy_090208-N-6523K-369_Cmdr._Greg_McGuire,_a_center_for_the_aircraft_carrier_USS_George_Washington_(CVN_73)_Rugby_Football_Club,_pushes_into_a_maul_during_a_game.jpg", similar: true },
  rg_ball_place: { author: "Pierre-Selim", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0", source: "https://commons.wikimedia.org/wiki/File:ST_vs_CO_2012-03-10_-_34_-_Try_by_Florian_Fritz.jpg" },
  rg_ball_twist: { author: "U.S. Marine Corps / Christian McGinnis", license: "Public domain", licenseUrl: "https://commons.wikimedia.org/wiki/Commons:Licensing", source: "https://commons.wikimedia.org/wiki/File:1st_MLG_Marines_and_Sailors_participate_in_the_Artemis_Program_(8716483).jpg", similar: true },
  rg_accel_sprint: { author: "U.S. Space Force / Odette Acosta", license: "Public domain", licenseUrl: "https://commons.wikimedia.org/wiki/Commons:Licensing", source: "https://commons.wikimedia.org/wiki/File:Buckley_Claims_Victory_at_Denver_Broncos_Salute_to_Service_Boot_Camp_(10043740).jpg" },
  rg_flying_sprint: { author: "Tulane Public Relations", license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0", source: "https://commons.wikimedia.org/wiki/File:Tulane_Track_and_Field_sprinting,_George_G._Westfeldt_Complex_and_Danny_Thiel_Track.jpg" },
  rg_get_up_sprint: { author: "U.S. Marine Corps / Ryan Young", license: "Public domain", licenseUrl: "https://commons.wikimedia.org/wiki/Commons:Licensing", source: "https://commons.wikimedia.org/wiki/File:Airborne_Burpee.jpg", similar: true },
  rg_tackle_shadow: { author: "Julian Fleischer", license: "CC BY-SA 3.0", licenseUrl: "http://creativecommons.org/licenses/by-sa/3.0/", source: "https://commons.wikimedia.org/wiki/File:Rugby_tackling.png", similar: true },
  rg_wall_scrum: { author: "Al Green", license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0", source: "https://commons.wikimedia.org/wiki/File:Scrum_machine_training.jpg", similar: true },
  rg_ruck_cleanout: { author: "Pierre-Selim Huard", license: "CC BY 3.0", licenseUrl: "https://creativecommons.org/licenses/by/3.0", source: "https://commons.wikimedia.org/wiki/File:2014_W6N_-_France_vs_Italy_-_Ruck_5549_-_Crop.jpg" },
};
