const ILE_DE_FRANCE = { latMin: 48.12, latMax: 49.25, lonMin: 1.44, lonMax: 3.56 };

function dansIleDeFrance(latitude, longitude) {
  return (
    latitude >= ILE_DE_FRANCE.latMin &&
    latitude <= ILE_DE_FRANCE.latMax &&
    longitude >= ILE_DE_FRANCE.lonMin &&
    longitude <= ILE_DE_FRANCE.lonMax
  );
}

module.exports = { dansIleDeFrance, ILE_DE_FRANCE };
