import React, { useState, useEffect } from 'react';
import {
  Mail,
  Phone,
  MapPin,
  FileText,
  Upload,
  Save,
  LogOut,
  Plus,
  X,
  Camera,
} from 'lucide-react';

import { useJobs } from '@/context/JobContext';

interface ProfileScreenProps {
  onLogout?: () => void;
}

const ProfileScreen: React.FC<ProfileScreenProps> = ({ onLogout }) => {
  const { studentProfile, updateStudentProfile } = useJobs();
  const [isEditing, setIsEditing] = useState(false);
  const [activeTab, setActiveTab] = useState<'personal' | 'skills' | 'documents'>('personal');

  // Formulario de información personal
  const [profile, setProfile] = useState({
    fullName: 'Usuario',
    email: '',
    phone: '',
    location: '',
    bio: '',
    profileImage: 'https://api.dicebear.com/7.x/avataaars/svg?seed=usuario',
  });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (studentProfile) {
      setProfile((prev) => ({
        fullName: studentProfile.name || prev.fullName,
        email: typeof studentProfile?.uid === 'string' ? `${studentProfile.uid}@local` : prev.email,
        phone: prev.phone,
        location: prev.headline || prev.location,
        bio: studentProfile.headline || prev.bio,
        profileImage: prev.profileImage,
      }));
    }
  }, [studentProfile]);

  const [skills, setSkills] = useState([
    { id: 1, name: 'React', level: 'Avanzado' },
    { id: 2, name: 'TypeScript', level: 'Avanzado' },
    { id: 3, name: 'Node.js', level: 'Intermedio' },
    { id: 4, name: 'PostgreSQL', level: 'Intermedio' },
  ]);

  const [newSkill, setNewSkill] = useState('');
  const [newSkillLevel, setNewSkillLevel] = useState('Intermedio');

  const [documents, setDocuments] = useState([
    { id: 1, name: 'CV_Juan_Garcia.pdf', uploadedAt: '2024-01-15', size: '245 KB' },
    { id: 2, name: 'Certificado_React.pdf', uploadedAt: '2024-01-10', size: '120 KB' },
  ]);

  const handleAddSkill = () => {
    if (newSkill.trim()) {
      setSkills([
        ...skills,
        {
          id: Date.now(),
          name: newSkill,
          level: newSkillLevel,
        },
      ]);
      setNewSkill('');
      setNewSkillLevel('Intermedio');
    }
  };

  const handleRemoveSkill = (id: number) => {
    setSkills(skills.filter((s) => s.id !== id));
  };

  const handleSaveProfile = async () => {
    setSaving(true);
    try {
      await updateStudentProfile({
        name: profile.fullName,
        headline: profile.bio,
        skills: skills.map((s) => s.name),
        cvUrl: studentProfile?.cvUrl || null
      });
      setMessage('Perfil guardado correctamente');
      setIsEditing(false);
      setTimeout(() => setMessage(null), 2500);
    } catch (e) {
      console.error('Error saving profile', e);
      setMessage('Error guardando el perfil');
    } finally {
      setSaving(false);
    }
  };

  const handleUploadDocument = () => {
    // Simular carga de documento
    const newDoc = {
      id: Date.now(),
      name: `Documento_${new Date().toISOString().split('T')[0]}.pdf`,
      uploadedAt: new Date().toLocaleDateString('es-ES'),
      size: '150 KB',
    };
    setDocuments([...documents, newDoc]);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-lg p-6">
        <div className="flex items-start justify-between">
          <div className="flex items-start gap-4">
            <div className="relative">
              <img
                src={profile.profileImage}
                alt="Foto de perfil"
                className="w-16 h-16 rounded-full border-4 border-white shadow-lg"
              />
              {isEditing && (
                <button className="absolute bottom-0 right-0 bg-white text-blue-600 p-2 rounded-full shadow-lg hover:bg-gray-100">
                  <Camera size={16} />
                </button>
              )}
            </div>
            <div>
              <h1 className="text-3xl font-bold">{profile.fullName}</h1>
              <p className="opacity-90">{profile.bio}</p>
            </div>
          </div>
          <button
            onClick={onLogout}
            className="bg-white text-blue-600 px-4 py-2 rounded-lg font-semibold hover:bg-gray-100 transition-colors flex items-center gap-2"
          >
            <LogOut size={18} />
            Cerrar Sesión
          </button>
        </div>
      </div>

      {/* Información Rápida */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <InfoCard icon={<Mail size={20} />} label="Email" value={profile.email} />
        <InfoCard icon={<Phone size={20} />} label="Teléfono" value={profile.phone} />
        <InfoCard icon={<MapPin size={20} />} label="Ubicación" value={profile.location} />
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <div className="flex gap-4">
          {[
            { id: 'personal', label: '👤 Información Personal' },
            { id: 'skills', label: '💡 Habilidades' },
            { id: 'documents', label: '📄 Documentos' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as 'personal' | 'skills' | 'documents')}
              className={`px-4 py-2 font-medium transition-colors ${
                activeTab === tab.id
                  ? 'text-blue-600 border-b-2 border-blue-600'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Contenido de Tabs */}
      {activeTab === 'personal' && (
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold">Información Personal</h2>
            {!isEditing && (
              <button
                onClick={() => setIsEditing(true)}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                Editar
              </button>
            )}
          </div>

          {isEditing ? (
            <form className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Nombre Completo
                </label>
                <input
                  type="text"
                  value={profile.fullName}
                  onChange={(e) => setProfile({ ...profile, fullName: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={profile.email}
                    onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Teléfono</label>
                  <input
                    type="tel"
                    value={profile.phone}
                    onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Ubicación</label>
                <input
                  type="text"
                  value={profile.location}
                  onChange={(e) => setProfile({ ...profile, location: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Descripción Personal
                </label>
                <textarea
                  value={profile.bio}
                  onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                  rows={4}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {message && (
                <div
                  className={`p-3 rounded-lg text-sm ${
                    message.includes('Error')
                      ? 'bg-red-100 text-red-700'
                      : 'bg-green-100 text-green-700'
                  }`}
                >
                  {message}
                </div>
              )}

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={handleSaveProfile}
                  disabled={saving}
                  className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center justify-center gap-2 disabled:bg-green-400 disabled:cursor-not-allowed"
                >
                  {saving ? (
                    <div className="animate-spin h-5 w-5 border-2 border-white border-t-transparent rounded-full"></div>
                  ) : (
                    <Save size={18} />
                  )}
                  {saving ? 'Guardando...' : 'Guardar Cambios'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="flex-1 px-4 py-2 bg-gray-300 text-gray-700 rounded-lg hover:bg-gray-400 transition-colors"
                >
                  Cancelar
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <div>
                <p className="text-sm text-gray-600">Nombre Completo</p>
                <p className="text-lg font-medium text-gray-900">{profile.fullName}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Email</p>
                <p className="text-lg font-medium text-gray-900">{profile.email}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Teléfono</p>
                <p className="text-lg font-medium text-gray-900">{profile.phone}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Ubicación</p>
                <p className="text-lg font-medium text-gray-900">{profile.location}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Descripción</p>
                <p className="text-gray-900">{profile.bio}</p>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'skills' && (
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <h2 className="text-2xl font-bold mb-6">Habilidades Profesionales</h2>

          {/* Skills List */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-6">
            {skills.map((skill) => (
              <div
                key={skill.id}
                className="flex items-center justify-between p-4 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg border border-blue-200"
              >
                <div>
                  <p className="font-semibold text-gray-900">{skill.name}</p>
                  <p className="text-sm text-gray-600">{skill.level}</p>
                </div>
                <button
                  onClick={() => handleRemoveSkill(skill.id)}
                  className="text-red-600 hover:text-red-700"
                >
                  <X size={20} />
                </button>
              </div>
            ))}
          </div>

          {/* Agregar Nueva Habilidad */}
          <div className="border-t border-gray-200 pt-6">
            <h3 className="font-semibold text-gray-900 mb-4">Añadir Nueva Habilidad</h3>
            <div className="flex gap-3">
              <input
                type="text"
                placeholder="Nombre de la habilidad (ej: Python, AWS)"
                value={newSkill}
                onChange={(e) => setNewSkill(e.target.value)}
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <select
                value={newSkillLevel}
                onChange={(e) => setNewSkillLevel(e.target.value)}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option>Básico</option>
                <option>Intermedio</option>
                <option>Avanzado</option>
              </select>
              <button
                onClick={handleAddSkill}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
              >
                <Plus size={18} />
                Añadir
              </button>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'documents' && (
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <h2 className="text-2xl font-bold mb-6">Documentos y Certificados</h2>

          {documents.length > 0 ? (
            <div className="space-y-3 mb-6">
              {documents.map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border border-gray-200 hover:shadow-md transition-shadow"
                >
                  <div className="flex items-center gap-3">
                    <FileText className="text-blue-600" size={24} />
                    <div>
                      <p className="font-semibold text-gray-900">{doc.name}</p>
                      <p className="text-sm text-gray-600">
                        {doc.uploadedAt} • {doc.size}
                      </p>
                    </div>
                  </div>
                  <button className="text-blue-600 hover:text-blue-700 font-medium">
                    Descargar
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 mb-6">
              <FileText className="mx-auto text-gray-300 mb-3" size={48} />
              <p className="text-gray-600">No hay documentos subidos aún</p>
            </div>
          )}

          <button
            onClick={handleUploadDocument}
            className="w-full px-4 py-3 border-2 border-dashed border-blue-300 rounded-lg text-blue-600 font-semibold hover:bg-blue-50 transition-colors flex items-center justify-center gap-2"
          >
            <Upload size={20} />
            Subir Documento (CV, Certificados, etc.)
          </button>
        </div>
      )}
    </div>
  );
};

/**
 * Componente para mostrar información rápida
 */
interface InfoCardProps {
  icon: React.ReactNode;
  label: string;
  value: string;
}

const InfoCard: React.FC<InfoCardProps> = ({ icon, label, value }) => (
  <div className="bg-white border border-gray-200 rounded-lg p-4 flex items-center gap-3">
    <div className="text-blue-600">{icon}</div>
    <div>
      <p className="text-sm text-gray-600">{label}</p>
      <p className="font-semibold text-gray-900">{value}</p>
    </div>
  </div>
);

export default ProfileScreen;
