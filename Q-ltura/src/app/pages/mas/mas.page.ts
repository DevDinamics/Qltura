import { Component, OnInit, OnDestroy, ViewChild, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { SwPush } from '@angular/service-worker';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { 
  IonContent, 
  IonHeader, 
  IonToolbar, 
  IonTitle, 
  IonButtons, 
  IonButton, 
  IonModal, 
  IonToggle, 
  IonIcon,
  AlertController 
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { 
  personOutline, 
  notificationsOutline, 
  moon, 
  sunnyOutline,
  headsetOutline, 
  shieldCheckmarkOutline, 
  logOutOutline, 
  chevronForwardOutline,
  businessOutline,
  lockClosedOutline
} from 'ionicons/icons';

import { ThemeService } from '../../services/theme';
import { AuthService } from '../../services/auth.service';
import { UserSession } from '../../shared/models/user.model';

export interface MenuItem {
  id: string;
  label: string;
  icon: string;
  colorClass: 'purple' | 'orange' | 'blue' | 'green' | 'red' | 'dark';
  badge?: string;
  isBeta?: boolean;
  externalUrl?: string;
}

export interface MenuGroup {
  title: string;
  items: MenuItem[];
}

@Component({
  selector: 'app-mas',
  templateUrl: './mas.page.html',
  styleUrls: ['./mas.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IonContent,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    IonModal,
    IonToggle,
    IonIcon
  ]
})
export class MasPage implements OnInit, OnDestroy {

  @ViewChild('profileModal') profileModal!: IonModal;
  @ViewChild('notificationsModal') notificationsModal!: IonModal;

  private destroy$ = new Subject<void>();
  private alertController = inject(AlertController);
  private themeService = inject(ThemeService);
  private authService = inject(AuthService);
  private swPush = inject(SwPush, { optional: true });
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  // Reemplaza esto con tu llave pública VAPID generada en el paso 1
private readonly VAPID_PUBLIC_KEY = 'BAK5FgKQyu8FCx5PGSASQBtiyJt9JbZy63nD9dZ6vllkUz0Lt1oP7Nm42opuekcVNx4pVlQpwszPlOJ0-LZ2KY4';

  isDarkMode: boolean = false;
  deviceNotificationsEnabled: boolean = false;
  isSubscribingPush: boolean = false;

  user: UserSession = {
    id: 'default',
    name: 'Ana López',
    email: 'ana.lopez@qualtop.com',
    role: 'Consultora Sr. de Software',
    department: 'Desarrollo & TI',
    company: 'Qualtop',
    avatar: 'https://i.pravatar.cc/150?img=32'
  };

  editUser: UserSession = { ...this.user };

  notificationPreferences = {
    official: true,
    events: true,
    emailDigest: false
  };

  accountItems: MenuItem[] = [
    { id: 'perfil', label: 'Mi Perfil y Cuenta', icon: 'person-outline', colorClass: 'purple' },
    { id: 'notificaciones', label: 'Notificaciones y alertas', icon: 'notifications-outline', colorClass: 'orange' }
  ];

  menuGroups: MenuGroup[] = [
    {
      title: 'SOPORTE Y AYUDA',
      items: [
        { 
          id: 'soporte', 
          label: 'Mesa de ayuda TI / Soporte', 
          icon: 'headset-outline', 
          colorClass: 'blue',
          externalUrl: 'https://qsupport.qualtop.com/login.html'
        }
      ]
    },
    {
      title: 'ORGANIZACIÓN Y LEGAL',
      items: [
        { id: 'empresa', label: 'Acerca de Q-ltura / Empresa', icon: 'business-outline', colorClass: 'purple' },
        { id: 'privacidad', label: 'Políticas de privacidad y datos', icon: 'lock-closed-outline', colorClass: 'blue' }
      ]
    }
  ];

  constructor() {
    addIcons({
      personOutline,
      notificationsOutline,
      moon,
      sunnyOutline,
      headsetOutline,
      shieldCheckmarkOutline,
      logOutOutline,
      chevronForwardOutline,
      businessOutline,
      lockClosedOutline
    });
  }

  ngOnInit(): void {
    // Sincronización de tema
    this.themeService.isDarkMode$
      .pipe(takeUntil(this.destroy$))
      .subscribe(isDark => {
        this.isDarkMode = isDark;
        this.cdr.markForCheck();
      });

    // Suscripción a sesión activa
    this.authService.currentUser$
      .pipe(takeUntil(this.destroy$))
      .subscribe(activeUser => {
        if (activeUser) {
          this.user = activeUser;
          this.editUser = { ...activeUser };
          this.cdr.markForCheck();
        }
      });

    // Validación inicial de permisos nativos
    if (typeof window !== 'undefined' && 'Notification' in window) {
      this.deviceNotificationsEnabled = Notification.permission === 'granted';
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  async canDismiss(data?: undefined, role?: string): Promise<boolean> {
    return role !== 'gesture';
  }

  openAccountModal(id: string): void {
    if (id === 'perfil') {
      this.editUser = { ...this.user };
      this.profileModal.present();
    } else if (id === 'notificaciones') {
      this.notificationsModal.present();
    }
  }

  onThemeToggleChange(event: any): void {
    const isChecked = event?.detail?.checked ?? event?.target?.checked ?? false;
    this.themeService.setDarkMode(isChecked);
    this.cdr.markForCheck();
  }

  async toggleDeviceNotifications(event: any): Promise<void> {
    const isChecked = event?.detail?.checked ?? event?.target?.checked ?? false;

    if (!isChecked) {
      this.deviceNotificationsEnabled = false;
      if (this.swPush?.isEnabled) {
        await this.swPush.unsubscribe().catch(() => null);
      }
      return;
    }

    // Validación especial para Safari en iOS cuando no está instalada como PWA
    const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent);
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;

    if (isIos && !isStandalone) {
      this.deviceNotificationsEnabled = false;
      this.cdr.markForCheck();
      await this.mostrarAlerta(
        'Instala la app primero',
        'En iPhone/iPad debes tocar el botón Compartir de Safari y seleccionar "Agregar a pantalla de inicio" para activar notificaciones push.'
      );
      return;
    }

    if (!('Notification' in window)) {
      this.deviceNotificationsEnabled = false;
      this.cdr.markForCheck();
      await this.mostrarAlerta('No compatible', 'Este navegador no soporta notificaciones nativas.');
      return;
    }

    this.isSubscribingPush = true;
    this.cdr.markForCheck();

    try {
      const permission = await Notification.requestPermission();

      if (permission !== 'granted') {
        this.deviceNotificationsEnabled = false;
        await this.mostrarAlerta(
          'Permiso denegado',
          'Debes permitir las notificaciones en la configuración de tu navegador o dispositivo.'
        );
        return;
      }

      this.deviceNotificationsEnabled = true;

      // 1. Registrar suscripción Push en segundo plano (si el Service Worker está activo)
      if (this.swPush?.isEnabled && this.VAPID_PUBLIC_KEY !== 'TU_VAPID_PUBLIC_KEY_AQUI') {
        const subscription = await this.swPush.requestSubscription({
          serverPublicKey: this.VAPID_PUBLIC_KEY
        });

        // Guardar la suscripción en tu backend / endpoint
        await fetch('/api/save-subscription', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: this.user.id,
            email: this.user.email,
            subscription
          })
        });
      }

      // 2. Disparar notificación de confirmación usando Service Worker (compatible con iOS)
      await this.triggerNativeNotification(
        '¡Notificaciones activadas!',
        `Hola ${this.user.name}, recibirás avisos importantes en tu dispositivo.`,
        this.user.avatar
      );

    } catch (error) {
      console.error('Error al suscribir notificaciones push:', error);
      this.deviceNotificationsEnabled = false;
      await this.mostrarAlerta(
        'No se pudo activar',
        'Ocurrió un problema al registrar el dispositivo. Asegúrate de estar usando la versión desplegada en HTTPS.'
      );
    } finally {
      this.isSubscribingPush = false;
      this.cdr.markForCheck();
    }
  }

  private async triggerNativeNotification(title: string, body: string, icon?: string): Promise<void> {
    if (!('Notification' in window) || Notification.permission !== 'granted') {
      return;
    }

    const options: NotificationOptions = {
      body,
      icon: icon || 'assets/icon/ios/192.png',
      badge: 'assets/icon/ios/72.png'
    };

    if ('serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.ready;
      if (registration && 'showNotification' in registration) {
        await registration.showNotification(title, options);
        return;
      }
    }

    new Notification(title, options);
  }

  saveProfile(modal: IonModal): void {
    this.user.name = this.editUser.name;
    modal.dismiss();
  }

  async onItemClick(item: MenuItem): Promise<void> {
    if (item.externalUrl) {
      window.open(item.externalUrl, '_blank', 'noopener,noreferrer');
      return;
    }

    if (item.isBeta) {
      await this.mostrarPropuestaBeta(item.label);
    }
  }

  async logout(): Promise<void> {
    const alert = await this.alertController.create({
      header: 'Cerrar sesión',
      message: '¿Estás seguro de que deseas salir del portal Q-ltura?',
      mode: 'ios',
      buttons: [
        {
          text: 'Cancelar',
          role: 'cancel'
        },
        {
          text: 'Cerrar sesión',
          role: 'destructive',
          handler: () => {
            this.authService.logout();
            this.router.navigate(['/login'], { replaceUrl: true });
          }
        }
      ]
    });

    await alert.present();
  }

  private async mostrarAlerta(header: string, message: string): Promise<void> {
    const alert = await this.alertController.create({
      header,
      message,
      mode: 'ios',
      buttons: ['Entendido']
    });
    await alert.present();
  }

  private async mostrarPropuestaBeta(tituloSeccion: string): Promise<void> {
    const alert = await this.alertController.create({
      header: 'Módulo en desarrollo',
      subHeader: tituloSeccion,
      message: 'Estamos diseñando un canal centralizado para gestionar requerimientos de TI y agilizar la atención entre equipos.',
      mode: 'ios',
      buttons: [{ text: 'Entendido', role: 'cancel' }]
    });
    await alert.present();
  }
}