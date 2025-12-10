import React from 'react';
import { Role } from '@/types';
import Button from '@/components/Button';

interface LoginScreenProps {
  onLogin: (role: Role) => void;
}

const LoginScreen: React.FC<LoginScreenProps> = ({ onLogin }) => {
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [loading, setLoading] = React.useState(false);

  const handleAuth = async (role: Role) => {
    setLoading(true);
    // Simulation: we ignore the password and allow quick role selection via buttons.
    // Optionally the user can type a friendly name in the email field, but it's not required.
    await new Promise((resolve) => setTimeout(resolve, 700));
    try {
      onLogin(role);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex h-screen w-full items-center justify-center bg-gray-50 p-4">
      <div className="w-full max-w-md bg-white p-8 rounded-2xl shadow-2xl shadow-blue-500/10 border border-gray-100">
        <div className="flex flex-col items-center mb-8">
          <div className="w-12 h-12 bg-blue-600 rounded-xl flex items-center justify-center text-white font-extrabold text-2xl shadow-lg shadow-blue-600/30 mb-3">
            C
          </div>
          <h2 className="text-2xl font-extrabold text-gray-900">Iniciar Sesión</h2>
          <p className="text-sm text-gray-500 mt-1">
            Accede a ChapaTuChamba para encontrar tu próximo empleo.
          </p>
        </div>

        <div className="space-y-4">
          <input
            type="email"
            placeholder="Correo Electrónico (Para simulación, ingrese: student, recruiter o admin)"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full p-3 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500 transition-colors"
          />
          <input
            type="password"
            placeholder="Contraseña (Ignorada en simulación)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full p-3 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500 transition-colors"
          />
        </div>

        <div className="mt-8 space-y-3">
          <Button
            onClick={() => handleAuth('student')}
            isLoading={loading && email === 'student'}
            className="w-full"
            fullWidth={true}
          >
            Entrar como Estudiante/Candidato
          </Button>

          <Button
            onClick={() => handleAuth('recruiter')}
            isLoading={loading && email === 'recruiter'}
            variant="secondary"
            fullWidth={true}
          >
            Entrar como Reclutador/Empresa
          </Button>

          <Button
            onClick={() => handleAuth('admin')}
            isLoading={loading && email === 'admin'}
            variant="danger"
            fullWidth={true}
          >
            Entrar como Administrador
          </Button>
        </div>

        <p className="text-xs text-center text-gray-400 mt-6">
          Al hacer clic, aceptas los{' '}
          <a href="#" className="underline hover:text-gray-500">
            Términos y Condiciones
          </a>
          .
        </p>
      </div>
    </div>
  );
};

export default LoginScreen;
