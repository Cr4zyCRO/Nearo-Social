// src/pages/SocialsPage.jsx
import { useState } from 'react';
import { observer } from 'mobx-react-lite';
import { Users, Circle } from 'lucide-react';
import Sidebar from '../components/common/Sidebar';
import MobileNav from '../components/common/MobileNav';
import FriendsTab from '../components/socials/FriendsTab';
import CirclesTab from '../components/socials/CirclesTab';

const SocialsPage = observer(() => {
  const [activeTab, setActiveTab] = useState('friends'); // 'friends' or 'circles'

  return (
    <div className="page">
      <Sidebar />
      
      <main className="page-with-sidebar">
        <div className="socials-container">
          {/* Header with Tabs */}
          <div className="socials-header">
            <h1 className="socials-title">Social</h1>
            
            <div className="socials-tabs">
              <button 
                onClick={() => setActiveTab('friends')}
                className={`socials-tab ${activeTab === 'friends' ? 'active' : ''}`}
              >
                <Users size={20} />
                <span>Friends</span>
              </button>
              <button 
                onClick={() => setActiveTab('circles')}
                className={`socials-tab ${activeTab === 'circles' ? 'active' : ''}`}
              >
                <Circle size={20} />
                <span>Circles</span>
              </button>
            </div>
          </div>

          {/* Tab Content */}
          <div className="socials-content">
            {activeTab === 'friends' ? <FriendsTab /> : <CirclesTab />}
          </div>
        </div>
      </main>
      
      <MobileNav />
    </div>
  );
});

export default SocialsPage;