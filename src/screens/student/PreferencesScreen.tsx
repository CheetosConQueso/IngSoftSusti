import React, { useState, useEffect } from 'react';
import { useJobs } from '@/context/JobContext';

const PreferencesScreen: React.FC = () => {
  const { preferences, updatePreferences } = useJobs();
  const [keywords, setKeywords] = useState<string>((preferences.keywords || []).join(', '));
  const [minSalary, setMinSalary] = useState<number>(preferences.minSalary || 0);
  const [locations, setLocations] = useState<string>((preferences.locations || []).join(', '));
  const [experience, setExperience] = useState<string>(preferences.experience || 'Sin experiencia');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setKeywords((preferences.keywords || []).join(', '));
    setMinSalary(preferences.minSalary || 0);
    setLocations((preferences.locations || []).join(', '));
    setExperience(preferences.experience || 'Sin experiencia');
  }, [preferences]);

  const handleSave = async () => {
    setSaving(true);
    const prefs = {
      keywords: keywords
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean),
      minSalary: Number(minSalary) || 0,
      locations: locations
        .split(',')
        .map((l) => l.trim())
        .filter(Boolean),
      experience,
    };
    await updatePreferences(prefs as any);
    setSaving(false);
  };

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">Preferencias</h1>
      <p className="text-gray-600 mb-6">
        Configura tus preferencias de empleo para recibir mejores recomendaciones.
      </p>

      <div className="bg-white p-6 rounded-lg shadow-sm max-w-2xl">
        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700">
            Palabras clave (separadas por coma)
          </label>
          <input
            value={keywords}
            onChange={(e) => setKeywords(e.target.value)}
            className="w-full mt-2 p-3 border rounded-lg"
            placeholder="Ej: react, node, ux"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">Salario mínimo (USD)</label>
            <input
              type="number"
              value={minSalary}
              onChange={(e) => setMinSalary(Number(e.target.value))}
              className="w-full mt-2 p-3 border rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Ubicaciones (coma)</label>
            <input
              value={locations}
              onChange={(e) => setLocations(e.target.value)}
              className="w-full mt-2 p-3 border rounded-lg"
              placeholder="Remoto, Santiago"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Experiencia</label>
            <select
              value={experience}
              onChange={(e) => setExperience(e.target.value)}
              className="w-full mt-2 p-3 border rounded-lg"
            >
              <option>Sin experiencia</option>
              <option>Junior</option>
              <option>Senior</option>
              <option>Lead</option>
            </select>
          </div>
        </div>

        <div className="flex gap-3">
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg"
          >
            {saving ? 'Guardando...' : 'Guardar Preferencias'}
          </button>
          <button
            onClick={() => {
              setKeywords('');
              setLocations('');
              setMinSalary(0);
            }}
            className="px-4 py-2 bg-gray-200 rounded-lg"
          >
            Reset
          </button>
        </div>
      </div>
    </div>
  );
};

export default PreferencesScreen;
