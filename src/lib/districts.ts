/** Approximate centres of Ugandan districts (lat, lng) for map pins. */
export const DISTRICTS: Record<string, [number, number]> = {
  Kampala: [0.3476, 32.5825], Wakiso: [0.4044, 32.4594], Mukono: [0.3533, 32.7553], Mpigi: [0.2250, 32.3136],
  Entebbe: [0.0512, 32.4637], Luwero: [0.8492, 32.4731], Nakaseke: [1.2231, 32.4278], Mityana: [0.4175, 32.0228],
  Mubende: [0.5575, 31.3950], Masaka: [-0.3338, 31.7341], Rakai: [-0.7200, 31.4839], Lyantonde: [-0.4031, 31.1581],
  Mbarara: [-0.6072, 30.6545], Bushenyi: [-0.5853, 30.2114], Ntungamo: [-0.8794, 30.2642], Kabale: [-1.2486, 29.9899],
  Kasese: [0.1833, 30.0833], "Fort Portal": [0.6710, 30.2750], Kabarole: [0.6710, 30.2750], Hoima: [1.4331, 31.3525],
  Masindi: [1.6744, 31.7150], Kiboga: [0.9161, 31.7742], Jinja: [0.4244, 33.2042], Iganga: [0.6092, 33.4686],
  Kamuli: [0.9472, 33.1197], Mbale: [1.0827, 34.1750], Tororo: [0.6928, 34.1809], Busia: [0.4544, 34.0758],
  Soroti: [1.7146, 33.6111], Kumi: [1.4608, 33.9361], Lira: [2.2499, 32.8999], Apac: [1.9756, 32.5386],
  Gulu: [2.7724, 32.2881], Kitgum: [3.2783, 32.8867], Arua: [3.0201, 30.9111], Adjumani: [3.3779, 31.7909],
  Moroto: [2.5345, 34.6666], Kotido: [3.0106, 34.1128], Kayunga: [0.7025, 32.8886], Buikwe: [0.3397, 33.0306],
};

export function districtCoords(name: string | null | undefined): [number, number] | null {
  if (!name) return null;
  const k = Object.keys(DISTRICTS).find((d) => d.toLowerCase() === name.trim().toLowerCase());
  return k ? DISTRICTS[k]! : null;
}
